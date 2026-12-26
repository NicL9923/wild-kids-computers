import { useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import { usePlatformOs } from '../../../toy-desktop/desktop/usePlatformOs.ts';
import { ActivityKeyboard, useKeyboardFace } from '../../shared/ActivityKeyboard.tsx';
import { readBoardLayout } from '../../shared/boardLayout.ts';
import { useInstruction } from '../../shared/instruction.ts';
import type { KeyMark } from '../../shared/KeyboardPicture.tsx';
import { US_LAYOUT } from '../../shared/layouts.ts';
import { screenKeysType } from '../../shared/ScreenKeyboard.tsx';
import { useTyping, type Stroke } from '../../shared/stroke.ts';
import './bigLetters.css';
import { judge } from './judge.ts';
import { NEXT_ITEM_MS, shiftFor, type ShiftLevel } from './level.ts';
import { charSpeech, itemShown, itemSpeech } from './speech.ts';
import { strings } from './strings.ts';

/** Other characters for one place before Shift and the key light up and the character is named. */
const WRONG_BEFORE_HELP = 2;
/** How long a pressed key stays lit on the picture. */
const PRESSED_MS = 300;

/** A key cap drawn for the combination to press: Shift, the key, or both. */
function KeyCap({ main, under, shift }: { main: string; under?: string; shift?: boolean }) {
  return (
    <span className='big-cap' data-cap={shift === true ? 'shift' : 'key'}>
      {shift === true && (
        <svg className='big-cap-arrow' viewBox='0 0 40 40' aria-hidden='true'>
          <path d='M20 4 L36 22 H27 V36 H13 V22 H4 Z' />
        </svg>
      )}
      <span className='big-cap-main'>{main}</span>
      {under !== undefined && <span className='big-cap-under'>{under}</span>}
    </span>
  );
}

/**
 * One thing to type at a time that needs Shift: a capital, a sign, or a short word. The keys to
 * hold and press are drawn as key caps and lit on the keyboard picture. Pressing the key without
 * Shift says to keep Shift held down; a key that is not the one changes nothing but a quiet nudge.
 *
 * Keys can come faster than the screen draws, so the key handler reads and writes the item, the
 * characters typed, and the wrong count in one live record, never the values of the last render.
 */
export default function BigLettersActivity({ level, kit }: ActivityProps<ShiftLevel>) {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [capsLock, setCapsLock] = useState(false);
  const [pressed, setPressed] = useState<string | null>(null);
  const chars = useRef<HTMLSpanElement>(null);
  const live = useRef({ index, typed, wrong });
  const item = level.items[index];
  if (item === undefined) throw new RangeError('A big-letters level has at least one item.');
  const want = item.chars[typed];
  const done = want === undefined;

  const os = usePlatformOs();
  const mac = os === 'mac';
  const face = useKeyboardFace(mac, want?.char, wrong);
  /** Where the next character is typed on the keyboard in front of the child. */
  const spot = want === undefined ? null : face.layout.placeOf(want.char);
  const needsShift = spot?.shift ?? want?.shift === true;
  /** The screen keyboard has the full keys only for a round the typing keys cannot type. */
  const keySet = level.items.every((each) => each.chars.every((char) => screenKeysType('typing', char.char)))
    ? 'typing'
    : 'full';

  // Each item is named as it comes up. Shift is asked for only where this keyboard needs it.
  const first = item.chars[0];
  const shiftFirst = item.kind !== 'word' && first !== undefined && (face.layout.placeOf(first.char)?.shift ?? true);
  const ask = shiftFirst ? (face.screen ? strings.tapShiftType : strings.holdShiftType) : strings.type;
  useInstruction(kit, `${String(index)}-${item.text}`, [ask, ...itemSpeech(item)], [ask, ...itemShown(item)]);

  function light(code: string): void {
    setPressed(code);
    kit.scope.setTimeout(() => setPressed((current) => (current === code ? null : current)), PRESSED_MS);
  }

  function onStroke(stroke: Stroke): void {
    const { index: at, typed: filledSoFar, wrong: wrongSoFar } = live.current;
    const current = level.items[at];
    const char = current?.chars[filledSoFar];
    if (current === undefined || char === undefined) return;
    if (stroke.repeat) return;
    if (stroke.key === 'CapsLock') {
      setCapsLock(stroke.capsLock);
      return;
    }
    // Shift on its own, keys that type nothing, and shortcuts are part of getting ready.
    if (stroke.char === null && stroke.key !== 'Dead') return;
    stroke.preventDefault();
    light(stroke.code);
    const keys = stroke.fromScreen ? US_LAYOUT : readBoardLayout(mac);
    const kind = judge(stroke, char, keys.placeOf(char.char));
    setCapsLock(stroke.capsLock);
    if (kind === 'caps-lock') {
      kit.hint(strings.capsLock);
      return;
    }
    if (kind !== 'right') {
      const count = wrongSoFar + 1;
      live.current = { ...live.current, wrong: count };
      setWrong(count);
      const holdShift = face.screen ? strings.tapShiftFirst : strings.holdShift;
      const letGo = face.screen ? strings.noShiftTap : strings.letGo;
      const say = kind === 'no-shift' ? holdShift : kind === 'extra-shift' ? letGo : undefined;
      kit.feedback.wrong({
        at: chars.current?.children[filledSoFar] ?? undefined,
        ...(say === undefined ? {} : { say }),
      });
      if (count === WRONG_BEFORE_HELP && kind === 'other') {
        kit.hint();
        void kit.speakSequence(charSpeech(char.char));
      }
      return;
    }
    kit.play('key-tap');
    const filled = filledSoFar + 1;
    live.current = { index: at, typed: filled, wrong: 0 };
    setWrong(0);
    setTyped(filled);
    if (filled < current.chars.length) return;
    kit.feedback.correct({ at: chars.current ?? undefined });
    kit.scope.setTimeout(() => {
      if (at + 1 >= level.items.length) {
        kit.roundComplete();
        return;
      }
      live.current = { index: at + 1, typed: 0, wrong: 0 };
      setIndex(at + 1);
      setTyped(0);
      setWrong(0);
    }, NEXT_ITEM_MS);
  }

  useTyping(kit, onStroke);

  const helped = wrong >= WRONG_BEFORE_HELP;
  const showCaps = want !== undefined && (level.help !== 'none' || helped);
  const showKey = want !== undefined && (level.help === 'keys' || helped || !needsShift);
  const marks: Record<string, KeyMark> = {};
  if (spot !== null && showCaps) {
    if (spot.shift) marks[shiftFor(spot.code)] = 'target';
    if (spot.alt) marks[mac ? 'AltLeft' : 'AltRight'] = 'target';
    if (showKey) marks[spot.code] = 'target';
  }
  if (capsLock) marks.CapsLock = 'target';
  if (pressed !== null) marks[pressed] = 'pressed';
  const say = () => void kit.speakSequence(itemSpeech(item));
  const label = () => void kit.speakLabel(itemSpeech(item));
  // A key cap shows the plain character under a sign, as printed on a real key.
  const modified = spot !== null && (spot.shift || spot.alt);
  const letter = want !== undefined && want.char.toLowerCase() !== want.char.toUpperCase();
  const under = modified && !letter ? (face.layout.faceOf(spot.code) ?? undefined) : undefined;

  return (
    <div className='big-stage' data-item={item.text} data-typed={typed} data-done={done} data-caps-lock={capsLock}>
      <div className='big-scene'>
        <button
          type='button'
          className='big-card'
          data-kind={item.kind}
          onClick={say}
          onPointerEnter={label}
          onFocus={label}
        >
          <span className='big-chars' ref={chars}>
            {item.chars.map((char, place) => (
              <span
                // A word can hold the same character twice, so the place is the key.
                key={place}
                className='big-char'
                data-state={place < typed ? 'typed' : place === typed ? 'next' : 'waiting'}
              >
                {char.char}
              </span>
            ))}
          </span>
        </button>
        <div className='big-combo' data-shown={showCaps}>
          {want !== undefined && showCaps && (
            <>
              {needsShift && <KeyCap main={t(strings.shiftKey)} shift />}
              {spot?.alt === true && <KeyCap main={t(mac ? strings.optionKey : strings.altGrKey)} shift />}
              {(needsShift || spot?.alt === true) && (
                <span className='big-combo-and' aria-hidden='true'>
                  {t(strings.plusMark)}
                </span>
              )}
              <KeyCap main={want.char} {...(under === undefined ? {} : { under })} />
            </>
          )}
        </div>
      </div>
      <ActivityKeyboard
        className='big-keyboard'
        face={face}
        keys={keySet}
        label={t(emojiNames.keyboard)}
        kit={kit}
        onStroke={onStroke}
        marks={marks}
      />
    </div>
  );
}
