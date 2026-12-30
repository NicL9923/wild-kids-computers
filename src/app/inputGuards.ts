/**
 * Root input handlers from "Keyboard and clipboard ownership" in docs/architecture.md.
 *
 * - Copy, cut, and paste go to an in-app toy clipboard and never touch the system clipboard.
 *   An adult's copied password cannot land in a toy app, and a child's text cannot leave.
 * - Text inside an element marked `data-no-copy`, such as a pretend password, is never copied
 *   or cut, even by a Select all that reaches over it.
 * - A held Enter or Space presses a button once, not over and over.
 * - A finger that slides while tapping a button still taps it, if it lifts over that button.
 * - Every native drag is cancelled. Moving things uses the activity kit's useCarry, and a drop
 *   from another program would carry system data in. A drag out of the window would also leave
 *   a file on the desktop.
 * - A click on a file input is cancelled, so no system file chooser opens. This is the second
 *   layer: the main process stops every chooser (electron/main/fileChooserBlock.ts), including
 *   one inside a closed shadow root, which this guard cannot see.
 */

import { isHeldPress } from '../activityShell/heldKey.ts';

/**
 * What the toy clipboard holds. Text for now; toy apps may add kinds.
 * @public
 */
export interface ToyClipboardContent {
  kind: 'text';
  text: string;
}

export interface ToyClipboard {
  read(): ToyClipboardContent | null;
  write(content: ToyClipboardContent): void;
  clear(): void;
  /** Called after every write or clear. Returns an unsubscribe function. */
  subscribe(listener: (content: ToyClipboardContent | null) => void): () => void;
}

export function createToyClipboard(): ToyClipboard {
  let content: ToyClipboardContent | null = null;
  const listeners = new Set<(content: ToyClipboardContent | null) => void>();
  const set = (next: ToyClipboardContent | null) => {
    content = next;
    for (const listener of listeners) listener(content);
  };
  return {
    read: () => content,
    write: (next) => set({ ...next }),
    clear: () => set(null),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/**
 * The app's one toy clipboard. Toy desktop apps and lessons read and write it.
 * @public
 */
export const toyClipboard: ToyClipboard = createToyClipboard();

type TextControl = HTMLInputElement | HTMLTextAreaElement;

const DRAG_EVENTS = ['dragstart', 'dragover', 'drop'] as const;

/**
 * A click on a file input, from the pointer, a label, the keyboard, or script, opens the
 * system's file chooser. Nothing in the app needs one, and a chooser is a system dialog outside
 * the bridge, so the click is cancelled before the input sees it. The composed path reaches an
 * input inside an open shadow root, where the document sees only the host as the target.
 */
function cancelFileChooser(event: Event): void {
  const [origin] = event.composedPath();
  if (origin instanceof HTMLInputElement && origin.type === 'file') event.preventDefault();
}

/** Input types whose value supports selection and setRangeText. */
const TEXT_INPUT_TYPES = new Set(['text', 'search', 'url', 'tel', 'password', '']);

function textControl(target: EventTarget | null): TextControl | null {
  if (target instanceof HTMLTextAreaElement) return target;
  if (target instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(target.type)) return target;
  return null;
}

/** Marks text that copy and cut never take, such as a pretend password a lesson builds. */
const NO_COPY = '[data-no-copy]';

/**
 * True when the copy starts in a no-copy element, or, outside a text field, when the page
 * selection reaches into one. A text field's selection is its own, whatever the page selection.
 */
function touchesNoCopy(doc: Document, target: EventTarget | null, control: TextControl | null): boolean {
  if (target instanceof Element && target.closest(NO_COPY) !== null) return true;
  if (control !== null) return false;
  const selection = doc.getSelection();
  if (selection === null || selection.rangeCount === 0) return false;
  const marked = [...doc.querySelectorAll(NO_COPY)];
  for (let index = 0; index < selection.rangeCount; index += 1) {
    const range = selection.getRangeAt(index);
    if (marked.some((element) => range.intersectsNode(element))) return true;
  }
  return false;
}

function selectedText(doc: Document, control: TextControl | null): string {
  if (control !== null) {
    const start = control.selectionStart ?? 0;
    const end = control.selectionEnd ?? start;
    // A password field never gives its text up, as in every browser.
    return control.type === 'password' ? '' : control.value.slice(start, end);
  }
  return doc.getSelection()?.toString() ?? '';
}

function replaceSelection(control: TextControl, text: string, inputType: string): void {
  if (control.readOnly || control.disabled) return;
  const start = control.selectionStart ?? control.value.length;
  const end = control.selectionEnd ?? start;
  // setRangeText bypasses maxLength and lets line breaks into single-line inputs.
  let inserted = control instanceof HTMLInputElement ? text.replace(/[\r\n]+/g, '') : text;
  if (control.maxLength >= 0) {
    const remaining = Math.max(0, control.maxLength - (control.value.length - (end - start)));
    inserted = inserted.slice(0, remaining);
  }
  if (inserted === '' && start === end) return;
  control.setRangeText(inserted, start, end, 'end');
  // setRangeText fires no input event. React and the toy apps listen for one.
  control.dispatchEvent(new InputEvent('input', { bubbles: true, inputType, data: inserted === '' ? null : inserted }));
}

function isEditableContent(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.isContentEditable;
}

function cancel(event: Event): void {
  event.preventDefault();
}

const PRESSABLE = 'button, a[href], summary, [role="button"]';

function cancelHeldPress(event: KeyboardEvent): void {
  if (isHeldPress(event) && event.target instanceof Element && event.target.closest(PRESSABLE) !== null) {
    event.preventDefault();
  }
}

/** A finger that slides this far may no longer make a click in the browser. */
const TAP_SLOP_PX = 10;

interface FingerPress {
  readonly button: HTMLButtonElement;
  readonly x: number;
  readonly y: number;
}

/**
 * Clicks a button that a finger pressed, slid on, and lifted over, which the browser would drop as
 * the start of a scroll. A page that did scroll was scrolling. Items the activity kit carries
 * follow the pointer themselves. A screen that uses the slide itself, such as to turn a page,
 * cancels the touchend, so this hears it last. Returns a function that removes the handlers.
 */
function installForgivingTaps(doc: Document): () => void {
  const presses = new Map<number, FingerPress>();
  const onStart = (event: TouchEvent) => {
    for (const touch of event.changedTouches) {
      const button = touch.target instanceof Element ? touch.target.closest('button') : null;
      if (button === null || button.disabled || button.hasAttribute('data-carry-item')) continue;
      presses.set(touch.identifier, { button, x: touch.clientX, y: touch.clientY });
    }
  };
  const onEnd = (event: TouchEvent) => {
    for (const touch of event.changedTouches) {
      const press = presses.get(touch.identifier);
      presses.delete(touch.identifier);
      if (press === undefined || !event.cancelable || event.defaultPrevented) continue;
      if (Math.hypot(touch.clientX - press.x, touch.clientY - press.y) < TAP_SLOP_PX) continue;
      const box = press.button.getBoundingClientRect();
      const over =
        touch.clientX >= box.left &&
        touch.clientX <= box.right &&
        touch.clientY >= box.top &&
        touch.clientY <= box.bottom;
      if (!over || !press.button.isConnected) continue;
      // Cancelling the end stops the browser from clicking as well.
      event.preventDefault();
      press.button.click();
    }
  };
  const onCancel = (event: TouchEvent) => {
    for (const touch of event.changedTouches) presses.delete(touch.identifier);
  };
  const forget = () => presses.clear();

  const stop = new AbortController();
  const capture = { capture: true, signal: stop.signal };
  doc.addEventListener('touchstart', onStart, { ...capture, passive: true });
  // In the bubble phase, after the screen's own handlers.
  doc.addEventListener('touchend', onEnd, { passive: false, signal: stop.signal });
  doc.addEventListener('touchcancel', onCancel, capture);
  doc.addEventListener('scroll', forget, capture);
  return () => stop.abort();
}

/**
 * Installs the handlers on the document in the capture phase, before any element sees the
 * event. Returns a function that removes them.
 */
export function installInputGuards(doc: Document, clipboard: ToyClipboard = toyClipboard): () => void {
  const onCopyOrCut = (event: ClipboardEvent) => {
    // Cancelling without setData leaves the system clipboard as it was.
    event.preventDefault();
    const control = textControl(event.target);
    // A selection that reaches no-copy text gives nothing, rather than the rest of the page.
    const text = touchesNoCopy(doc, event.target, control) ? '' : selectedText(doc, control);
    if (text !== '') clipboard.write({ kind: 'text', text });
    if (event.type !== 'cut' || text === '') return;
    if (control !== null) replaceSelection(control, '', 'deleteByCut');
    // oxlint-disable-next-line typescript/no-deprecated -- only way to delete inside arbitrary contenteditable while keeping the browser undo stack
    else if (isEditableContent(event.target)) doc.execCommand('delete');
  };

  const onPaste = (event: ClipboardEvent) => {
    // The event's clipboardData holds the system clipboard. It is never read.
    event.preventDefault();
    const content = clipboard.read();
    if (content === null) return;
    const control = textControl(event.target);
    if (control !== null) replaceSelection(control, content.text, 'insertFromPaste');
    // oxlint-disable-next-line typescript/no-deprecated -- only way to insert into arbitrary contenteditable while keeping the browser undo stack
    else if (isEditableContent(event.target)) doc.execCommand('insertText', false, content.text);
  };

  const capture = { capture: true };
  doc.addEventListener('copy', onCopyOrCut, capture);
  doc.addEventListener('cut', onCopyOrCut, capture);
  doc.addEventListener('paste', onPaste, capture);
  for (const type of DRAG_EVENTS) doc.addEventListener(type, cancel, capture);
  doc.addEventListener('click', cancelFileChooser, capture);
  doc.addEventListener('keydown', cancelHeldPress, capture);
  const removeForgivingTaps = installForgivingTaps(doc);
  return () => {
    removeForgivingTaps();
    doc.removeEventListener('keydown', cancelHeldPress, capture);
    doc.removeEventListener('click', cancelFileChooser, capture);
    doc.removeEventListener('copy', onCopyOrCut, capture);
    doc.removeEventListener('cut', onCopyOrCut, capture);
    doc.removeEventListener('paste', onPaste, capture);
    for (const type of DRAG_EVENTS) doc.removeEventListener(type, cancel, capture);
  };
}
