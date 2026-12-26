import { useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, numberHandle } from '../../../../core/strings/shared/index.ts';
import { usePlatformOs } from '../../../toy-desktop/desktop/usePlatformOs.ts';
import { ActivityKeyboard, useKeyboardFace } from '../../shared/ActivityKeyboard.tsx';
import { useInstruction } from '../../shared/instruction.ts';
import { rowOf } from '../../shared/keyboardLayout.ts';
import type { KeyMark } from '../../shared/KeyboardPicture.tsx';
import { useStillHint } from '../../shared/stillHint.ts';
import { useTyping, type Stroke } from '../../shared/stroke.ts';
import { NEXT_DIGIT_MS, type NumberRowLevel } from './level.ts';
import { strings } from './strings.ts';
import './numberRow.css';

const WRONG_BEFORE_HELP = 2;
const PRESSED_MS = 300;

/**
 * One big digit on a card with that many apples. Pressing the right digit rolls the apples into
 * the bowl below. Pressing another digit names the digit that was pressed.
 */
export default function NumberRowActivity({ level, band, kit }: ActivityProps<NumberRowLevel>) {
  const [index, setIndex] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [pressed, setPressed] = useState<string | null>(null);
  const [found, setFound] = useState(false);
  const card = useRef<HTMLButtonElement>(null);
  const live = useRef({ index, wrong, found });
  const digit = level.digits[index];
  if (digit === undefined) throw new RangeError('A number-row level has at least one digit.');
  const digitName = numberHandle(digit);
  const os = usePlatformOs();
  const face = useKeyboardFace(os === 'mac', String(digit), wrong);
  const prompt = [face.screen ? strings.tap : strings.press, digitName] as const;

  useInstruction(kit, `${String(index)}-${String(digit)}`, prompt);
  const still = useStillHint(kit, band, prompt, `${String(index)}-${String(digit)}`);

  function light(code: string): void {
    setPressed(code);
    kit.scope.setTimeout(() => setPressed((current) => (current === code ? null : current)), PRESSED_MS);
  }

  function onStroke(stroke: Stroke): void {
    const { index: at, wrong: wrongSoFar, found: done } = live.current;
    if (done || stroke.repeat || stroke.char === null || stroke.char.trim() === '') return;
    light(stroke.code);
    stroke.preventDefault();
    const want = level.digits[at];
    if (want === undefined) return;
    if (stroke.char !== String(want)) {
      const count = wrongSoFar + 1;
      live.current = { ...live.current, wrong: count };
      setWrong(count);
      const typedName = /^[0-9]$/.test(stroke.char) ? numberHandle(Number(stroke.char)) : undefined;
      kit.feedback.wrong({
        at: card.current ?? undefined,
        ...(typedName === undefined ? {} : { say: typedName }),
      });
      if (count === WRONG_BEFORE_HELP && level.help !== 'key') kit.hint();
      return;
    }
    live.current = { ...live.current, found: true };
    setFound(true);
    kit.play('pop');
    kit.feedback.correct({ at: card.current ?? undefined });
    kit.scope.setTimeout(() => {
      if (at + 1 >= level.digits.length) {
        kit.roundComplete();
        return;
      }
      live.current = { index: at + 1, wrong: 0, found: false };
      setIndex(at + 1);
      setWrong(0);
      setFound(false);
    }, NEXT_DIGIT_MS);
  }

  useTyping(kit, onStroke);

  const target = `Digit${String(digit)}`;
  const showKey = level.help === 'key' || wrong >= WRONG_BEFORE_HELP || found || still;
  const marks: Record<string, KeyMark> = {};
  if (showKey) marks[target] = 'target';
  if (pressed !== null) marks[pressed] = 'pressed';

  return (
    <div className='numrow-stage' data-digit={digit} data-found={found}>
      <div className='numrow-scene'>
        <button
          ref={card}
          type='button'
          className='numrow-card'
          onPointerEnter={() => void kit.speakLabel(digitName)}
          onFocus={() => void kit.speakLabel(digitName)}
          onClick={() => void kit.speak(digitName)}
        >
          <span className='numrow-digit'>{String(digit)}</span>
          <span className='numrow-apples' aria-hidden='true' data-rolled={found}>
            {Array.from({ length: digit }, (_, i) => (
              <span key={i} className='numrow-apple' style={{ transitionDelay: `${String(i * 45)}ms` }}>
                <Emoji id='apple' decorative />
              </span>
            ))}
          </span>
        </button>
        <div className='numrow-bowl' data-filled={found} aria-hidden='true'>
          <svg viewBox='0 0 180 72' className='numrow-bowl-art'>
            <path d='M16 20h148c-8 34-34 46-74 46S24 54 16 20z' className='numrow-bowl-body' />
            <ellipse cx='90' cy='20' rx='74' ry='12' className='numrow-bowl-rim' />
          </svg>
          {found && digit > 0 && (
            <span className='numrow-bowl-apples'>
              {Array.from({ length: digit }, (_, i) => (
                <span key={i} className='numrow-bowl-apple'>
                  <Emoji id='apple' decorative />
                </span>
              ))}
            </span>
          )}
        </div>
      </div>
      <ActivityKeyboard
        className='numrow-keyboard'
        face={face}
        keys='numbers'
        label={t(emojiNames.keyboard)}
        kit={kit}
        onStroke={onStroke}
        marks={marks}
        rowHint={level.help === 'row' && !showKey ? rowOf(target) : null}
      />
    </div>
  );
}
