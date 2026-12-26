import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type SyntheticEvent } from 'react';
import { activeField, type TextFieldId } from '../model/fields.ts';
import type { CaretMove, TextEditOp, TextEditorState } from '../model/textEditor.ts';
import { useDesktopContext } from './desktopContext.ts';
import { textEdit } from './textDiff.ts';

export interface ToyTextFieldProps {
  readonly windowId: string;
  readonly field: TextFieldId;
  readonly editor: TextEditorState;
  /** The accessible name. Pass text from t(). */
  readonly label: string;
  readonly className?: string;
  /** Enter in a one-line field, such as saving from the name field. */
  readonly onEnter?: () => void;
  readonly onEscape?: () => void;
  /** The keyboard moved somewhere else, such as a click elsewhere. */
  readonly onBlur?: () => void;
  /** Takes keyboard focus when it appears, such as a name field that opens for typing. */
  readonly focusOnMount?: boolean;
}

type TextControl = HTMLTextAreaElement | HTMLInputElement;

const ARROWS: Readonly<Record<string, CaretMove>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  Home: 'line-start',
  End: 'line-end',
};

/** The caret move for a key, or null. The primary modifier with Home or End goes to either end. */
function caretMove(event: KeyboardEvent, mac: boolean): CaretMove | null {
  const primary = mac ? event.metaKey : event.ctrlKey;
  if (event.altKey) return null;
  if (primary) {
    if (event.key === 'Home' || (mac && event.key === 'ArrowUp')) return 'text-start';
    if (event.key === 'End' || (mac && event.key === 'ArrowDown')) return 'text-end';
    if (mac && event.key === 'ArrowLeft') return 'line-start';
    if (mac && event.key === 'ArrowRight') return 'line-end';
    return null;
  }
  if (event.ctrlKey || event.metaKey) return null;
  return ARROWS[event.key] ?? null;
}

/** True for a key that types one character: a letter, digit, mark, space, or emoji. */
function isTypedKey(event: KeyboardEvent): boolean {
  return !event.ctrlKey && !event.metaKey && !event.altKey && Array.from(event.key).length === 1;
}

/**
 * A real text box whose text, caret, and selection live in the model. Each key becomes a model
 * operation, so typing, Backspace, Delete, the arrows, Shift selection, and undo behave the same
 * everywhere and every change is an event a lesson can see. Edits the browser makes on its own,
 * such as an input method or the app's clipboard guard, are replayed through the model too.
 * Shortcuts with the primary modifier go up to the desktop, which runs the menu command.
 */
export function ToyTextField({
  windowId,
  field,
  editor,
  label,
  className,
  onEnter,
  onEscape,
  onBlur,
  focusOnMount,
}: ToyTextFieldProps) {
  const { desktop, os } = useDesktopContext();
  const ref = useRef<TextControl | null>(null);
  const composing = useRef(false);
  const mac = os === 'mac';

  const send = (op: TextEditOp) => desktop.dispatch({ type: 'text', windowId, field, op });

  // Keep the box's selection where the model says, whenever the box has focus.
  useLayoutEffect(() => {
    const element = ref.current;
    if (element === null || element.ownerDocument.activeElement !== element || composing.current) return;
    const start = Math.min(editor.anchor, editor.caret);
    const end = Math.max(editor.anchor, editor.caret);
    const direction = editor.anchor > editor.caret ? 'backward' : 'forward';
    if (element.selectionStart !== start || element.selectionEnd !== end) {
      element.setSelectionRange(start, end, direction);
    }
  });

  useLayoutEffect(() => {
    if (focusOnMount === true && document.documentElement.dataset.oneButtonActive !== 'true') {
      ref.current?.focus();
    }
  }, [focusOnMount]);

  // On a tablet the system keyboard shrinks the app, which can leave the box below the fold of
  // its window or dialog. While the box has focus, it is scrolled back into view as they resize.
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const element = ref.current;
    const frame = element?.closest('.td-window, .td-dialog');
    if (!focused || !element || !frame) return undefined;
    const observer = new ResizeObserver(() => element.scrollIntoView({ block: 'nearest' }));
    observer.observe(frame);
    return () => observer.disconnect();
  }, [focused]);

  function onKeyDown(event: KeyboardEvent<TextControl>): void {
    if (composing.current || event.nativeEvent.isComposing) return;
    let op: TextEditOp | null = null;
    const move = caretMove(event, mac);
    if (move !== null) op = { type: 'move', move, extend: event.shiftKey };
    else if (event.key === 'Backspace' && !event.ctrlKey && !event.metaKey) op = { type: 'backspace' };
    else if (event.key === 'Delete' && !event.ctrlKey && !event.metaKey) op = { type: 'delete' };
    else if (event.key === 'Enter') {
      if (!editor.multiline) {
        event.preventDefault();
        event.stopPropagation();
        onEnter?.();
        return;
      }
      op = { type: 'insert', text: '\n' };
    } else if (event.key === 'Escape' && onEscape !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
      return;
    } else if (isTypedKey(event)) op = { type: 'insert', text: event.key };
    if (op === null) return;
    event.preventDefault();
    event.stopPropagation();
    send(op);
  }

  function isActiveField(): boolean {
    const owner = desktop.current().windows.find((window) => window.id === windowId);
    return owner !== undefined && activeField(owner.app) === field;
  }

  function syncSelection(element: TextControl): void {
    const start = element.selectionStart ?? 0;
    const end = element.selectionEnd ?? start;
    const backward = element.selectionDirection === 'backward';
    const anchor = backward ? end : start;
    const caret = backward ? start : end;
    if (anchor !== editor.anchor || caret !== editor.caret) send({ type: 'select', anchor, caret });
  }

  /** A selection made with the pointer, or by the browser. */
  function onSelect(event: SyntheticEvent<TextControl>): void {
    if (composing.current) return;
    syncSelection(event.currentTarget);
  }

  /**
   * Copy from the macOS Edit menu or context menu. `inputGuards` already wrote `toyClipboard` in
   * the capture phase; dispatching the command lets lessons see the `copied` event too.
   */
  function onCopy(event: SyntheticEvent<TextControl>): void {
    const element = event.currentTarget;
    if (composing.current || element.closest('[data-no-copy]') !== null || !isActiveField()) return;
    syncSelection(element);
    if ((element.selectionStart ?? 0) === (element.selectionEnd ?? 0)) return;
    desktop.dispatch({ type: 'command', windowId, command: 'copy' });
  }

  /** An edit the model did not make, such as an input method or the clipboard guard. */
  function reconcile(element: TextControl): void {
    const edit = textEdit(editor.text, element.value);
    if (edit === null) return;
    send({ type: 'select', anchor: edit.start, caret: edit.end });
    send(edit.insert === '' ? { type: 'delete' } : { type: 'insert', text: edit.insert });
  }

  /**
   * `inputGuards` routes DOM cut and paste into `replaceSelection`, which fires an `input` event
   * synchronously before bubble-phase `onCut`/`onPaste`. Route those through the desktop command
   * instead of `reconcile` so reducer events fire once without double-inserting text.
   */
  function onChange(event: SyntheticEvent<TextControl>): void {
    if (composing.current) return;
    const element = event.currentTarget;
    const native = event.nativeEvent;
    const inputType = 'inputType' in native && typeof native.inputType === 'string' ? native.inputType : '';
    if (inputType === 'deleteByCut' && isActiveField()) {
      if (element.closest('[data-no-copy]') !== null) return;
      const result = desktop.dispatch({ type: 'command', windowId, command: 'cut' });
      if (result.events.some((ev) => ev.type === 'rejected')) reconcile(element);
      return;
    }
    if (inputType === 'insertFromPaste' && isActiveField()) {
      const result = desktop.dispatch({ type: 'command', windowId, command: 'paste' });
      if (result.events.some((ev) => ev.type === 'rejected')) reconcile(element);
      return;
    }
    reconcile(element);
  }

  const shared = {
    className,
    value: editor.text,
    'aria-label': label,
    spellCheck: false,
    autoComplete: 'off',
    autoCapitalize: 'off',
    onKeyDown,
    onFocus: () => setFocused(true),
    onBlur: () => {
      setFocused(false);
      onBlur?.();
    },
    onSelect,
    onCopy,
    onChange,
    onCompositionStart: () => {
      composing.current = true;
    },
    onCompositionEnd: (event: SyntheticEvent<TextControl>) => {
      composing.current = false;
      reconcile(event.currentTarget);
    },
    'data-text-field': field,
  };

  return editor.multiline ? (
    <textarea
      {...shared}
      ref={(element) => {
        ref.current = element;
      }}
    />
  ) : (
    <input
      {...shared}
      type='text'
      ref={(element) => {
        ref.current = element;
      }}
    />
  );
}
