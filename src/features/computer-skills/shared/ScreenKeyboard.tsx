import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import { t, type StringHandle } from '../../../core/strings/defineStrings.ts';
import { US_LAYOUT } from './layouts.ts';
import type { KeyMark } from './KeyboardPicture.tsx';
import { KeySymbol, type SymbolName } from './KeySymbol.tsx';
import './keyboardPicture.css';
import './screenKeyboard.css';
import { strings as screenKeyStrings } from './strings.ts';
import { screenStroke, type Stroke } from './stroke.ts';

/**
 * A keyboard to tap, for a device with no real keyboard. It holds only the keys an activity
 * uses, so each one is large. It is a plain US layout. Every key acts as the finger lands, two
 * fingers work at once, and Shift and Command can be held or tapped. No key takes focus, so a
 * text box keeps its caret.
 */

/** The keys an activity needs. */
export type ScreenKeySet = 'letters' | 'numbers' | 'typing' | 'full' | 'arrows' | 'jump' | 'edit';

/** A key and its width in units; a number alone is a space of that width. */
type Slot = readonly [code: string, width: number] | number;

interface KeyRow {
  /** The row of the keyboard picture, for the row hint. */
  readonly row: number;
  readonly slots: readonly Slot[];
}

const keys = (codes: string): Slot[] => Array.from(codes, (letter) => [`Key${letter}`, 1]);
const one = (...codes: string[]): Slot[] => codes.map((code) => [code, 1]);
const TOP = keys('QWERTYUIOP');
const HOME = keys('ASDFGHJKL');
const BOTTOM = keys('ZXCVBNM');
const row = (index: number, ...slots: Slot[]): KeyRow => ({ row: index, slots });

const SETS: Readonly<Record<ScreenKeySet, readonly KeyRow[]>> = {
  letters: [row(1, ...TOP), row(2, ...HOME), row(3, ...BOTTOM)],
  numbers: [row(0, ...one(...Array.from('1234567890', (digit) => `Digit${digit}`)))],
  typing: [
    row(1, ...TOP, ['Backspace', 1.5]),
    row(2, ...HOME, ...one('Semicolon', 'Quote'), ['Enter', 1.5]),
    row(3, ['ShiftLeft', 1.5], ...BOTTOM, ...one('Comma', 'Period', 'Slash'), ['ShiftRight', 1.5]),
    row(4, ['Space', 6]),
  ],
  full: [
    row(0, ...one(...Array.from('1234567890', (digit) => `Digit${digit}`), 'Minus', 'Equal'), ['Backspace', 1.5]),
    row(1, ...TOP),
    row(2, ...HOME, ...one('Semicolon', 'Quote'), ['Enter', 1.5]),
    row(3, ['ShiftLeft', 1.5], ...BOTTOM, ...one('Comma', 'Period', 'Slash'), ['ShiftRight', 1.5]),
    row(4, ['Space', 6]),
  ],
  arrows: [row(3, 1, ['ArrowUp', 1], 1), row(4, ...one('ArrowLeft', 'ArrowDown', 'ArrowRight'))],
  jump: [row(4, ['Space', 6], 0.5, ['Enter', 2.5])],
  edit: [
    row(1, ...TOP, ['Backspace', 1.5]),
    row(2, ...HOME, ['Delete', 1.5]),
    row(3, ['ShiftLeft', 1.5], ...BOTTOM, ...one('Comma', 'Period'), ['ShiftRight', 1.5]),
    row(4, ['Command', 2], ['Space', 4], ...one('ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight')),
  ],
};

type Modifier = 'shift' | 'command';

const modifierOf = (code: string): Modifier | null =>
  code === 'ShiftLeft' || code === 'ShiftRight'
    ? 'shift'
    : code === 'MetaLeft' || code === 'ControlLeft'
      ? 'command'
      : null;

const ARROWS: Readonly<Record<string, { readonly turn: number; readonly name: StringHandle }>> = {
  ArrowUp: { turn: 0, name: screenKeyStrings.up },
  ArrowRight: { turn: 90, name: screenKeyStrings.right },
  ArrowDown: { turn: 180, name: screenKeyStrings.down },
  ArrowLeft: { turn: 270, name: screenKeyStrings.left },
};

interface Cap {
  /** The accessible name, where the text on the key is a symbol or nothing. */
  readonly name?: string;
  readonly symbol?: SymbolName;
  readonly turn?: number;
  readonly text?: string;
  /** The sign Shift makes, shown above the plain one. */
  readonly over?: string;
}

function capOf(code: string, mac: boolean, apple: boolean): Cap {
  const s = screenKeyStrings;
  const arrow = ARROWS[code];
  if (arrow !== undefined) return { symbol: 'arrow', turn: arrow.turn, name: t(arrow.name) };
  if (modifierOf(code) === 'shift') return { symbol: 'shift', text: t(s.shift) };
  if (code === 'MetaLeft') return { text: t(s.command) };
  if (code === 'ControlLeft') return { text: t(s.control) };
  if (code === 'Space') return { name: t(s.space) };
  if (code === 'Enter') return { symbol: 'enter', text: t(apple ? s.return : s.enter) };
  if (code === 'Backspace') return { symbol: 'backspace', text: t(mac ? s.delete : s.backspace) };
  if (code === 'Delete') return { symbol: 'forward-delete', text: t(mac ? s.forwardDeleteMac : s.forwardDelete) };
  const plain = US_LAYOUT.faceOf(code) ?? '';
  if (/^[a-z]$/.test(plain)) return { text: plain.toUpperCase() };
  return { text: plain, over: US_LAYOUT.shiftedOf(code) ?? '' };
}

/** The `KeyboardEvent.key` a screen key types. */
function keyOf(code: string, shift: boolean): string {
  if (code === 'Space') return ' ';
  if (modifierOf(code) === 'shift') return 'Shift';
  if (code === 'MetaLeft') return 'Meta';
  if (code === 'ControlLeft') return 'Control';
  return (shift ? US_LAYOUT.shiftedOf(code) : US_LAYOUT.faceOf(code)) ?? code;
}

/** True when the screen keys of a set can type the character: its key, and Shift if it needs one. */
export function screenKeysType(set: ScreenKeySet, char: string): boolean {
  const codes = SETS[set].flatMap(({ slots }) => slots.flatMap((slot) => (typeof slot === 'number' ? [] : [slot[0]])));
  if (char === '\n') return codes.includes('Enter');
  if (char === '\b') return codes.includes('Backspace');
  const place = US_LAYOUT.placeOf(char);
  if (place === null) return false;
  return codes.includes(place.code) && (!place.shift || codes.some((code) => modifierOf(code) === 'shift'));
}

export interface ScreenKeyboardProps {
  readonly keys: ScreenKeySet;
  /** True for Apple's key names and Command. */
  readonly mac: boolean;
  /** The accessible name of the keyboard. */
  readonly label: string;
  readonly kit: Pick<ActivityKit<unknown>, 'scope'>;
  readonly onStroke: (stroke: Stroke) => void;
  readonly marks?: Readonly<Record<string, KeyMark>>;
  /** A row to tint, 0 at the top of the keyboard picture. */
  readonly rowHint?: number | null;
}

export function ScreenKeyboard({
  keys: set,
  mac,
  label,
  kit,
  onStroke,
  marks = {},
  rowHint = null,
}: ScreenKeyboardProps) {
  // Two fingers can land before the screen draws, so the modifiers live in a ref.
  const modifiers = useRef({
    /** Which modifier each finger is holding. */
    fingers: new Map<number, Modifier>(),
    /** Tapped on, for the next key. */
    latched: new Set<Modifier>(),
    /** Held while another key was pressed, so it does not stay on. */
    used: new Set<Modifier>(),
    /** A tapped Shift that has moved the arrows, so it ends with the next other key. */
    spent: false,
  });
  /** The modifiers that are on, as drawn. */
  const [drawn, setDrawn] = useState<ReadonlySet<Modifier>>(() => new Set());
  const isOn = (modifier: Modifier) =>
    modifiers.current.latched.has(modifier) || [...modifiers.current.fingers.values()].includes(modifier);
  const redraw = () => setDrawn(new Set([...modifiers.current.latched, ...modifiers.current.fingers.values()]));

  const release = useEffectEvent((event: globalThis.PointerEvent) => {
    const { fingers, latched, used } = modifiers.current;
    const modifier = fingers.get(event.pointerId);
    if (modifier === undefined) return;
    fingers.delete(event.pointerId);
    if (![...fingers.values()].includes(modifier) && !used.delete(modifier)) latched.add(modifier);
    redraw();
  });

  useEffect(() => {
    const stopUp = kit.scope.listen(window, 'pointerup', release);
    const stopCancel = kit.scope.listen(window, 'pointercancel', release);
    return () => {
      stopUp();
      stopCancel();
    };
  }, [kit.scope]);

  function emit(code: string): void {
    const shift = isOn('shift');
    const command = isOn('command');
    onStroke(
      screenStroke(keyOf(code, shift), code, { shiftKey: shift, metaKey: mac && command, ctrlKey: !mac && command }),
    );
  }

  /** A key goes down, by a finger or, with no pointer, by a screen reader. */
  function press(code: string, pointer: number | null): void {
    const { fingers, latched, used } = modifiers.current;
    const modifier = modifierOf(code);
    // Selecting with a tapped Shift is done once another key comes: a child has no finger to lift.
    if (modifiers.current.spent && !code.startsWith('Arrow')) {
      modifiers.current.spent = false;
      if (latched.delete('shift') && modifier === 'shift') {
        redraw();
        return;
      }
    }
    if (modifier !== null) {
      // A second tap turns it off again.
      if (latched.delete(modifier)) {
        redraw();
        return;
      }
      if (pointer === null) latched.add(modifier);
      else {
        used.delete(modifier);
        fingers.set(pointer, modifier);
      }
      emit(code);
      redraw();
      return;
    }
    emit(code);
    for (const held of fingers.values()) used.add(held);
    // Shift stays on across arrows, so a child can select letter after letter.
    if (!code.startsWith('Arrow')) latched.delete('shift');
    else if (latched.has('shift')) modifiers.current.spent = true;
    latched.delete('command');
    redraw();
  }

  const apple = mac;
  const codeOf = (code: string) => (code === 'Command' ? (mac ? 'MetaLeft' : 'ControlLeft') : code);
  // A mark on a Shift key the set does not have goes to the one it has.
  const markOf = (code: string): KeyMark | 'none' => marks[code] ?? 'none';
  const units = Math.max(
    ...SETS[set].map(({ slots }) =>
      slots.reduce<number>((sum, slot) => sum + (typeof slot === 'number' ? slot : slot[1]), 0),
    ),
  );

  return (
    <fieldset
      className='screen-keys'
      data-set={set}
      aria-label={label}
      // React passes a custom property through; the type only knows the standard ones.
      style={{ '--sk-units': units, '--sk-rows': SETS[set].length } as CSSProperties}
    >
      {SETS[set].map(({ row: at, slots }) => (
        <div key={at} className='screen-keys-row' data-row-hint={rowHint === at ? at : undefined}>
          {slots.map((slot, place) => {
            if (typeof slot === 'number') {
              // A row never changes its spaces, so the place is the key.
              return <span key={place} className='screen-key-space' style={{ '--sk-width': slot } as CSSProperties} />;
            }
            const code = codeOf(slot[0]);
            const cap = capOf(code, mac, apple);
            const modifier = modifierOf(code);
            return (
              <button
                key={code}
                type='button'
                tabIndex={-1}
                className='screen-key'
                style={{ '--sk-width': slot[1] } as CSSProperties}
                data-key={code}
                data-mark={markOf(code)}
                aria-label={cap.name}
                aria-pressed={modifier === null ? undefined : drawn.has(modifier)}
                onPointerDown={(event: PointerEvent) => {
                  if (event.pointerType === 'mouse' && event.button !== 0) return;
                  event.preventDefault();
                  press(code, event.pointerId);
                }}
                onClick={(event: MouseEvent) => {
                  if (event.detail === 0) press(code, null);
                }}
              >
                {cap.symbol !== undefined && (
                  <svg className='screen-key-symbol' viewBox='-36 -30 72 60' aria-hidden='true'>
                    <KeySymbol
                      symbol={cap.symbol}
                      {...(cap.turn === undefined ? {} : { transform: `rotate(${String(cap.turn)})` })}
                    />
                  </svg>
                )}
                {cap.over !== undefined && <span className='screen-key-over'>{cap.over}</span>}
                {cap.text !== undefined && (
                  <span className='screen-key-text' data-word={cap.text.length > 1}>
                    {cap.text}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </fieldset>
  );
}
