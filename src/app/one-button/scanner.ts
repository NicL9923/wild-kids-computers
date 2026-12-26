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

const HIGHLIGHT_SCROLL_MARGIN_PX = 16;

function isEditable(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(EDITABLE_SELECTOR) !== null;
}

function isScrollableOverflow(overflow: string): boolean {
  return overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay';
}

/**
 * Reveals `element` inside each scrollable ancestor before lighting it, leaving room for the
 * thick scan outline without scrolling when the element is already fully visible.
 */
function revealInScrollContainers(element: HTMLElement): void {
  const view = element.ownerDocument.defaultView;
  if (view === null) return;
  if (view.getComputedStyle(element).position === 'fixed') return;
  let container = element.parentElement;
  while (container !== null) {
    const style = view.getComputedStyle(container);
    const canScrollY = isScrollableOverflow(style.overflowY) && container.scrollHeight > container.clientHeight;
    const canScrollX = isScrollableOverflow(style.overflowX) && container.scrollWidth > container.clientWidth;
    if (canScrollY || canScrollX) {
      const elRect = element.getBoundingClientRect();
      const boxRect = container.getBoundingClientRect();
      if (canScrollY) {
        const margin = Math.min(HIGHLIGHT_SCROLL_MARGIN_PX, Math.max(0, (container.clientHeight - elRect.height) / 2));
        const viewTop = boxRect.top + container.clientTop;
        const viewBottom = viewTop + container.clientHeight;
        if (elRect.top < viewTop + margin) {
          container.scrollTop += elRect.top - (viewTop + margin);
        } else if (elRect.bottom > viewBottom - margin) {
          container.scrollTop += elRect.bottom - (viewBottom - margin);
        }
      }
      if (canScrollX) {
        const margin = Math.min(HIGHLIGHT_SCROLL_MARGIN_PX, Math.max(0, (container.clientWidth - elRect.width) / 2));
        const viewLeft = boxRect.left + container.clientLeft;
        const viewRight = viewLeft + container.clientWidth;
        if (elRect.left < viewLeft + margin) {
          container.scrollLeft += elRect.left - (viewLeft + margin);
        } else if (elRect.right > viewRight - margin) {
          container.scrollLeft += elRect.right - (viewRight - margin);
        }
      }
    }
    if (style.position === 'fixed') break;
    container = container.parentElement;
  }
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

  // StepPicker carries both `.wk-activity-screen` and `data-screen="steps"`, so check it first.
  const steps = doc.querySelector('[data-screen="steps"]');
  if (steps !== null) return steps;

  const activity = doc.querySelector('.wk-activity-screen');
  if (activity !== null) {
    if (activity.getAttribute('data-one-button') !== 'true') return null;
    if (activity.querySelector('[data-resting="true"]') !== null) return null;
    return activity;
  }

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
  const hasTaskStrip = root.querySelector('[data-task-strip]') !== null;
  const result: HTMLElement[] = [];
  for (const element of candidates) {
    if (element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true') continue;
    if (element.dataset.scanSkip === 'true' || element.dataset.scanEscape === 'true') continue;
    // Carry handles are driven by drag or keyboard carry, so a switch click would be ignored.
    if (element.hasAttribute('data-carry-item')) continue;
    // When a task strip is present, reach background windows through their task button instead.
    if (hasTaskStrip && element.closest('.td-window[data-focused="false"]') !== null) continue;
    if (!isElementVisible(element, root)) continue;
    result.push(element);
  }
  return result;
}

interface PendingPress {
  readonly pointerId: number;
  readonly element: HTMLElement;
  readonly root: Element;
}

export interface OneButtonScannerOptions {
  readonly intervalMs: number;
  /** Called right after clicking the lit element. Tests can pass a spy. */
  readonly onActivate?: (element: HTMLElement) => void;
  /** Defaults to false so highlighting never triggers focus side effects or window activation. */
  readonly shouldFocus?: () => boolean;
  /** Notifies the host when an editable control gains or loses focus while scanning is enabled. */
  readonly onEditableFocusChange?: (editing: boolean) => void;
}

export function installOneButtonScanner(doc: Document, options: OneButtonScannerOptions): () => void {
  const view = doc.defaultView ?? globalThis;
  const html = doc.documentElement;
  let currentRoot: Element | null = null;
  let currentElement: HTMLElement | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let pendingPress: PendingPress | null = null;
  let suppressAutoFocus = false;
  let suppressNextClick = false;
  let clearSuppressTimer: ReturnType<typeof setTimeout> | null = null;
  let resyncTimer: ReturnType<typeof setTimeout> | null = null;
  let lastEditing = isEditable(doc.activeElement);
  let disposed = false;

  if (html !== null) html.dataset.oneButtonActive = 'true';

  const notifyEditable = () => {
    const editing = isEditable(doc.activeElement);
    if (editing !== lastEditing) {
      lastEditing = editing;
      options.onEditableFocusChange?.(editing);
    }
  };
  options.onEditableFocusChange?.(lastEditing);

  const clearHighlight = () => {
    if (currentElement !== null) {
      currentElement.removeAttribute('data-scan-current');
      currentElement = null;
    }
  };

  const applyHighlight = (element: HTMLElement) => {
    revealInScrollContainers(element);
    if (currentElement !== element) {
      clearHighlight();
      currentElement = element;
      element.setAttribute('data-scan-current', 'true');
    }
    if (options.shouldFocus?.() === true && !isEditable(doc.activeElement)) {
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
    notifyEditable();
    if (pendingPress !== null) return;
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
    if (disposed || pendingPress !== null) return;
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

  const scheduleResync = (restartTimer: boolean, releaseFocusGuard = false) => {
    if (resyncTimer !== null) clearTimeout(resyncTimer);
    resyncTimer = setTimeout(() => {
      resyncTimer = null;
      if (releaseFocusGuard) {
        if (suppressAutoFocus && isEditable(doc.activeElement) && doc.activeElement instanceof HTMLElement) {
          doc.activeElement.blur();
        }
        suppressAutoFocus = false;
      }
      sync(restartTimer);
    }, 0);
  };

  const activateElement = (target: HTMLElement) => {
    const keepOutOfText = !isEditable(target);
    if (keepOutOfText) suppressAutoFocus = true;
    target.click();
    if (keepOutOfText && isEditable(doc.activeElement) && doc.activeElement instanceof HTMLElement) {
      doc.activeElement.blur();
    }
    options.onActivate?.(target);
    scheduleResync(true, keepOutOfText);
  };

  const activateCurrent = (): boolean => {
    sync(false);
    if (currentRoot === null || currentElement === null) return false;
    activateElement(currentElement);
    return true;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (isEditable(event.target)) {
      suppressAutoFocus = false;
      return;
    }
    if (event.key !== ' ' && event.key !== 'Enter') {
      suppressAutoFocus = false;
      return;
    }
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    sync(false);
    if (currentRoot === null || currentElement === null) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    activateCurrent();
  };

  const onKeyDownBubble = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (!isEditable(doc.activeElement) || !(doc.activeElement instanceof HTMLElement)) return;
    event.preventDefault();
    doc.activeElement.blur();
    scheduleResync(true);
  };

  const onPointerDown = (event: PointerEvent) => {
    suppressAutoFocus = false;
    if (!event.isPrimary || isEditable(event.target)) return;
    if (event.target instanceof Element && event.target.closest('[data-scan-escape="true"]') !== null) return;
    if (pendingPress !== null) return;
    sync(false);
    if (currentRoot === null || currentElement === null) return;
    pendingPress = { pointerId: event.pointerId, element: currentElement, root: currentRoot };
    stopTimer();
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  const onPointerEnd = (event: PointerEvent) => {
    if (pendingPress === null || event.pointerId !== pendingPress.pointerId) return;
    const press = pendingPress;
    pendingPress = null;
    if (event.type !== 'pointerup') {
      sync(true);
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressNextClick = true;
    if (clearSuppressTimer !== null) clearTimeout(clearSuppressTimer);
    clearSuppressTimer = setTimeout(() => {
      clearSuppressTimer = null;
      suppressNextClick = false;
    }, 0);
    const root = findScanRoot(doc);
    if (
      root !== null &&
      root === press.root &&
      press.element.isConnected &&
      scannableButtons(root).includes(press.element)
    ) {
      activateElement(press.element);
      return;
    }
    scheduleResync(true);
  };

  const onClick = (event: MouseEvent) => {
    // Keyboard clicks and our own target.click() send detail 0 and must pass straight through.
    if (event.detail === 0) return;
    if (event.target instanceof Element && event.target.closest('[data-scan-escape="true"]') !== null) return;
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

  const onFocusIn = (event: FocusEvent) => {
    if (suppressAutoFocus && isEditable(event.target) && event.target instanceof HTMLElement) {
      event.target.blur();
      notifyEditable();
      return;
    }
    sync(false);
  };

  const onFocusOut = () => {
    scheduleResync(true);
  };

  const onWindowBlur = () => {
    if (pendingPress === null) return;
    pendingPress = null;
    sync(true);
  };

  const observer = new MutationObserver(() => {
    sync(false);
  });

  const stop = new AbortController();
  const listenerOptions = { capture: true, signal: stop.signal };
  doc.addEventListener('keydown', onKeyDown, listenerOptions);
  doc.addEventListener('keydown', onKeyDownBubble, { signal: stop.signal });
  doc.addEventListener('pointerdown', onPointerDown, listenerOptions);
  doc.addEventListener('pointerup', onPointerEnd, listenerOptions);
  doc.addEventListener('pointercancel', onPointerEnd, listenerOptions);
  doc.addEventListener('click', onClick, listenerOptions);
  doc.addEventListener('focusin', onFocusIn, listenerOptions);
  doc.addEventListener('focusout', onFocusOut, listenerOptions);
  view.addEventListener('blur', onWindowBlur, { signal: stop.signal });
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
        'data-focused',
        'data-scan-skip',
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
    pendingPress = null;
    suppressAutoFocus = false;
    if (clearSuppressTimer !== null) clearTimeout(clearSuppressTimer);
    if (resyncTimer !== null) clearTimeout(resyncTimer);
    observer.disconnect();
    stop.abort();
    clearHighlight();
    if (html !== null) delete html.dataset.oneButtonActive;
    options.onEditableFocusChange?.(false);
  };
}
