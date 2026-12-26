import { useEffect, useState } from 'react';
import { toyClipboard } from '../../../app/inputGuards.ts';
import { t } from '../../../core/strings/defineStrings.ts';
import { shortcutFor, type KeyPress, type ModifierKey } from '../model/commands.ts';
import { commandForKey } from '../model/menus.ts';
import { focusedWindow } from '../model/state.ts';
import { useDesktopContext } from './desktopContext.ts';
import { MODIFIER_NAMES } from './labels.ts';
import { strings } from './strings.ts';

/** The letters of the editing shortcuts. Y is for Redo on Windows and Linux. */
const LETTERS_MAC = ['A', 'C', 'V', 'X', 'Z'] as const;
const LETTERS_PC = ['A', 'C', 'V', 'X', 'Y', 'Z'] as const;

interface Held {
  readonly primary: boolean;
  readonly shift: boolean;
}

const NOTHING_HELD: Held = { primary: false, shift: false };

/** True on a finger-first screen, or once a finger has touched this one. */
function useFingers(): boolean {
  const { kit } = useDesktopContext();
  const [fingers, setFingers] = useState(
    () => typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(pointer: coarse)').matches,
  );
  useEffect(
    () =>
      kit.scope.listen(document, 'pointerdown', (event: PointerEvent) => {
        if (event.pointerType === 'touch') setFingers(true);
      }),
    [kit.scope],
  );
  return fingers;
}

/**
 * Keys on the screen for the shortcut lessons, which have no menus: for a finger on a tablet,
 * and as the picture a hint points at. A finger cannot hold one key and press another, so Ctrl
 * or Command and Shift stay down until a letter is pressed, as sticky keys do.
 */
export function ToyKeys() {
  const { desktop, kit, os, parts, highlight } = useDesktopContext();
  const [held, setHeld] = useState(NOTHING_HELD);
  const fingers = useFingers();
  const hinted = highlight?.kind === 'shortcut' ? shortcutFor(highlight.command, os) : undefined;
  if (!fingers && hinted === undefined) return null;

  const primary: ModifierKey = os === 'mac' ? 'command' : 'control';
  const letters = os === 'mac' ? LETTERS_MAC : LETTERS_PC;

  function press(letter: string): void {
    if (!held.primary) {
      void kit.speak(os === 'mac' ? strings.commandFirst : strings.controlFirst);
      return;
    }
    setHeld(NOTHING_HELD);
    const front = focusedWindow(desktop.current());
    if (front === undefined) return;
    const keys: KeyPress = {
      key: letter,
      ctrlKey: os !== 'mac',
      metaKey: os === 'mac',
      shiftKey: held.shift,
      altKey: false,
    };
    const command = commandForKey(desktop.current(), front.id, keys, os, toyClipboard);
    if (command === null || parts.hiddenCommands.includes(command)) return;
    desktop.dispatch({ type: 'command', windowId: front.id, command });
  }

  const modifier = (which: keyof Held, name: ModifierKey) => (
    <button
      type='button'
      className='td-toy-key td-toy-key-wide'
      data-toy-key={which}
      data-highlight={hinted?.[which] === true}
      aria-pressed={held[which]}
      onClick={() => setHeld({ ...held, [which]: !held[which] })}
    >
      {t(MODIFIER_NAMES[name])}
    </button>
  );

  return (
    // A press keeps the keyboard and the text selection where they are.
    <fieldset className='td-toy-keys' data-toy-keys onPointerDown={(event) => event.preventDefault()}>
      <legend className='wk-visually-hidden'>{t(strings.toyKeys)}</legend>
      {modifier('primary', primary)}
      {modifier('shift', 'shift')}
      {letters.map((letter) => (
        <button
          key={letter}
          type='button'
          className='td-toy-key'
          data-toy-key={letter}
          data-highlight={hinted?.key === letter}
          onClick={() => press(letter)}
        >
          {letter}
        </button>
      ))}
    </fieldset>
  );
}
