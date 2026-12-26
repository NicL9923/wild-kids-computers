/**
 * Drops a second pointer press within half a second when "Ignore extra clicks" is on.
 *
 * Exempt:
 * - Knock knock (teaches double-click)
 * - Typing activities (children tap keys quickly on the screen keyboard)
 * - Toy calculator keys (children tap repeated digits like 11 or 100)
 * - The parent corner (adults changing settings)
 */

export const EXTRA_CLICK_WINDOW_MS = 500;

export const EXEMPT_ACTIVITIES = [
  'knock-knock',
  'any-key-party',
  'find-the-key',
  'arrow-key-maze',
  'space-and-enter',
  'type-the-word',
  'big-letters',
  'fix-the-sentence',
  'typing-course',
  'shortcut-workshop',
] as const;

const EXEMPT_SELECTOR = [
  ...EXEMPT_ACTIVITIES.map((id) => `[data-activity="${id}"]`),
  '[data-calculator-key]',
  '.wk-parent',
].join(', ');

function isExempt(doc: Document, target: EventTarget | null): boolean {
  // When the parent corner is open, its screen, gate, and portaled dialogs stay responsive.
  if (doc.querySelector('.wk-parent') !== null) return true;
  return target instanceof Element && target.closest(EXEMPT_SELECTOR) !== null;
}

export function installExtraClickGuard(doc: Document, now: () => number = () => performance.now()): () => void {
  let lastPointerDown: number | null = null;
  let lastClick: number | null = null;
  const blockedPointers = new Set<number>();

  const onPointerDown = (event: PointerEvent) => {
    if (!event.isPrimary || isExempt(doc, event.target)) return;
    const time = now();
    if (lastPointerDown !== null && time - lastPointerDown < EXTRA_CLICK_WINDOW_MS) {
      blockedPointers.add(event.pointerId);
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    lastPointerDown = time;
  };

  const onPointerEnd = (event: PointerEvent) => {
    const blocked = blockedPointers.delete(event.pointerId);
    if (!blocked || event.type !== 'pointerup' || isExempt(doc, event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  const onClick = (event: MouseEvent) => {
    // Keyboard activations (Enter or Space) send detail 0 and are not stray pointer clicks.
    if (event.detail === 0 || isExempt(doc, event.target)) return;
    const time = now();
    if (lastClick !== null && time - lastClick < EXTRA_CLICK_WINDOW_MS) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    lastClick = time;
  };

  const onDblClick = (event: MouseEvent) => {
    if (isExempt(doc, event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  const stop = new AbortController();
  const options = { capture: true, signal: stop.signal };
  doc.addEventListener('pointerdown', onPointerDown, options);
  doc.addEventListener('pointerup', onPointerEnd, options);
  doc.addEventListener('pointercancel', onPointerEnd, options);
  doc.addEventListener('click', onClick, options);
  doc.addEventListener('dblclick', onDblClick, options);
  return () => stop.abort();
}
