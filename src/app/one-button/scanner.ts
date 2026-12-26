import type { Settings } from '../../core/storage/schemas.ts';

/**
 * One-button play (single-switch scanning). Lights up real buttons one by one in DOM order so
 * exit and replay stay at the front of the turn. Pressing Space or Enter, or tapping or clicking
 * anywhere, picks the lit button.
 *
 * Scanning stops whenever the parent corner or any dialog is open, when an editable control has
 * focus, while an activity is resting between rounds, or on screens that need typing, dragging,
 * drawing, or free-play tools.
 */

export const SCAN_INTERVAL_MS: Readonly<Record<Settings['oneButtonSpeed'], number>> = {
  slow: 3000,
  medium: 2000,
  fast: 1200,
};

const FIELD_GUIDE_SCAN_VIEWS = new Set(['shelf', 'topic', 'demo', 'check', 'practice']);

const HIDDEN_ANCESTOR_SELECTOR = '[hidden], [inert], [aria-hidden="true"], [data-off="true"]';

const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable="true"]';

function isEditable(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(EDITABLE_SELECTOR) !== null;
}

function isElementVisible(element: HTMLElement, root: Element): boolean {
  if (element.closest(HIDDEN_ANCESTOR_SELECTOR) !== null) return false;
  const view = element.ownerDocument.defaultView;
  if (view === null) return true;
  let current: Element | null = element;
  while (current !== null) {
    const style = view.getComputedStyle(current);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (current === root) break;
    current = current.parentElement;
  }
  return true;
}

/** Finds the active screen container that one-button play should scan, or null if none. */
export function findScanRoot(doc: Document): Element | null {
  if (doc.querySelector('.wk-parent, [role="dialog"], [role="alertdialog"]') !== null) return null;
  if (isEditable(doc.activeElement)) return null;

  const finish = doc.querySelector('.wk-finish');
  if (finish !== null) return finish;

  const activity = doc.querySelector('.wk-activity-screen');
  if (activity !== null) {
    if (activity.getAttribute('data-one-button') !== 'true') return null;
    if (activity.querySelector('[data-resting="true"]') !== null) return null;
    return activity;
  }

  const steps = doc.querySelector('[data-screen="steps"]');
  if (steps !== null) return steps;

  const area = doc.querySelector('.wk-area-screen');
  if (area !== null) return area;

  const home = doc.querySelector('.wk-home');
  if (home !== null) return home;

  const guide = doc.querySelector('.fg');
  if (guide !== null) {
    const view = guide.getAttribute('data-view');
    if (view !== null && FIELD_GUIDE_SCAN_VIEWS.has(view) && guide.querySelector('[data-doit-kind]') === null) {
      return guide;
    }
    return null;
  }

  return null;
}

/** Every visible, enabled button or tab inside `root`, in DOM order. */
export function scannableButtons(root: Element): HTMLElement[] {
  const candidates = root.querySelectorAll<HTMLElement>('button, [role="tab"]');
  const result: HTMLElement[] = [];
  for (const element of candidates) {
    if (element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true') continue;
    if (element.dataset.scanSkip === 'true') continue;
    if (!isElementVisible(element, root)) continue;
    result.push(element);
  }
  return result;
}

export interface OneButtonScannerOptions {
  readonly intervalMs: number;
  /** Called right after clicking the lit element. Tests can pass a spy. */
  readonly onActivate?: (element: HTMLElement) => void;
  /** Allows tests to override focus behavior. */
  readonly shouldFocus?: () => boolean;
}

export function installOneButtonScanner(doc: Document, options: OneButtonScannerOptions): () => void {
  const view = doc.defaultView ?? globalThis;
  let currentRoot: Element | null = null;
  let currentElement: HTMLElement | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let activePointerId: number | null = null;
  let suppressNextClick = false;
  let clearSuppressTimer: ReturnType<typeof setTimeout> | null = null;
  let resyncTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const clearHighlight = () => {
    if (currentElement !== null) {
      currentElement.removeAttribute('data-scan-current');
      currentElement = null;
    }
  };

  const applyHighlight = (element: HTMLElement) => {
    if (currentElement !== element) {
      clearHighlight();
      currentElement = element;
      element.setAttribute('data-scan-current', 'true');
    }
    if (options.shouldFocus?.() !== false && !isEditable(doc.activeElement)) {
      element.focus({ preventScroll: true });
    }
  };

  const stopTimer = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const startTimer = () => {
    stopTimer();
    timer = setInterval(() => advance(), options.intervalMs);
  };

  const sync = (restartTimer: boolean) => {
    if (disposed) return;
    const root = findScanRoot(doc);
    if (root === null) {
      currentRoot = null;
      clearHighlight();
      stopTimer();
      return;
    }
    const items = scannableButtons(root);
    if (items.length === 0) {
      currentRoot = root;
      clearHighlight();
      stopTimer();
      return;
    }
    const rootChanged = root !== currentRoot;
    currentRoot = root;
    const stillValid = currentElement !== null && items.includes(currentElement);
    if (rootChanged || !stillValid) {
      const first = items[0];
      if (first !== undefined) applyHighlight(first);
      startTimer();
    } else if (restartTimer || timer === null) {
      startTimer();
    }
  };

  const advance = () => {
    if (disposed) return;
    const root = findScanRoot(doc);
    if (root === null) {
      currentRoot = null;
      clearHighlight();
      stopTimer();
      return;
    }
    const items = scannableButtons(root);
    if (items.length === 0) {
      currentRoot = root;
      clearHighlight();
      stopTimer();
      return;
    }
    if (root !== currentRoot) {
      currentRoot = root;
      const first = items[0];
      if (first !== undefined) applyHighlight(first);
      return;
    }
    const index = currentElement === null ? -1 : items.indexOf(currentElement);
    const next = items[(index + 1) % items.length];
    if (next !== undefined) applyHighlight(next);
  };

  const scheduleResync = (restartTimer: boolean) => {
    if (resyncTimer !== null) clearTimeout(resyncTimer);
    resyncTimer = setTimeout(() => {
      resyncTimer = null;
      sync(restartTimer);
    }, 0);
  };

  const activateCurrent = (): boolean => {
    sync(false);
    if (currentRoot === null || currentElement === null) return false;
    const target = currentElement;
    target.click();
    options.onActivate?.(target);
    scheduleResync(true);
    return true;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (isEditable(event.target)) return;
    sync(false);
    if (currentRoot === null || currentElement === null) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    activateCurrent();
  };

  const onPointerDown = (event: PointerEvent) => {
    if (!event.isPrimary || isEditable(event.target)) return;
    sync(false);
    if (currentRoot === null || currentElement === null) return;
    activePointerId = event.pointerId;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  const onPointerEnd = (event: PointerEvent) => {
    if (activePointerId === null || event.pointerId !== activePointerId) return;
    activePointerId = null;
    if (event.type !== 'pointerup') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressNextClick = true;
    if (clearSuppressTimer !== null) clearTimeout(clearSuppressTimer);
    clearSuppressTimer = setTimeout(() => {
      clearSuppressTimer = null;
      suppressNextClick = false;
    }, 0);
    activateCurrent();
  };

  const onClick = (event: MouseEvent) => {
    // Keyboard clicks and our own target.click() send detail 0 and must pass straight through.
    if (event.detail === 0) return;
    if (suppressNextClick) {
      suppressNextClick = false;
      if (clearSuppressTimer !== null) {
        clearTimeout(clearSuppressTimer);
        clearSuppressTimer = null;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (isEditable(event.target)) return;
    sync(false);
    if (currentRoot === null || currentElement === null) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    activateCurrent();
  };

  const observer = new MutationObserver(() => {
    sync(false);
  });

  const stop = new AbortController();
  const listenerOptions = { capture: true, signal: stop.signal };
  doc.addEventListener('keydown', onKeyDown, listenerOptions);
  doc.addEventListener('pointerdown', onPointerDown, listenerOptions);
  doc.addEventListener('pointerup', onPointerEnd, listenerOptions);
  doc.addEventListener('pointercancel', onPointerEnd, listenerOptions);
  doc.addEventListener('click', onClick, listenerOptions);
  doc.addEventListener('focusin', () => sync(false), listenerOptions);
  if (doc.body !== null) {
    observer.observe(doc.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'data-view',
        'data-one-button',
        'data-resting',
        'data-off',
        'disabled',
        'aria-disabled',
        'inert',
        'hidden',
        'data-doit-kind',
      ],
    });
  }

  // Initial sync after the current frame paints.
  if (typeof view.requestAnimationFrame === 'function') {
    const rafId = view.requestAnimationFrame(() => sync(true));
    stop.signal.addEventListener('abort', () => view.cancelAnimationFrame(rafId), { once: true });
  } else {
    sync(true);
  }

  return () => {
    disposed = true;
    stopTimer();
    if (clearSuppressTimer !== null) clearTimeout(clearSuppressTimer);
    if (resyncTimer !== null) clearTimeout(resyncTimer);
    observer.disconnect();
    stop.abort();
    clearHighlight();
  };
}
