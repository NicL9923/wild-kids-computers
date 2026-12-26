import { useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, letterNames } from '../../../../core/strings/shared/index.ts';
import { usePlatformOs } from '../../../toy-desktop/desktop/usePlatformOs.ts';
import { ActivityKeyboard, useKeyboardFace } from '../../shared/ActivityKeyboard.tsx';
import { useInstruction } from '../../shared/instruction.ts';
import { useStillHint } from '../../shared/stillHint.ts';
import { rowOf, isLetter } from '../../shared/keyboardLayout.ts';
import type { KeyMark } from '../../shared/KeyboardPicture.tsx';
import { useTyping, type Stroke } from '../../shared/stroke.ts';
import './findTheKey.css';
import { NEXT_LETTER_MS, type KeyLevel } from './level.ts';
import { strings } from './strings.ts';

/** Wrong keys for one target before its key lights up. */
const WRONG_BEFORE_HELP = 2;
/** How long a pressed key stays lit on the picture. */
const PRESSED_MS = 300;

/**
 * One big letter at a time, spoken, with the keyboard below. The child presses the real key, or
 * taps it on screen; either case counts. Another character lights the key that was pressed and
 * gets a neutral nudge. After two, the right key lights up.
 *
 * Keys can come faster than the screen draws, so the key handler reads and writes the wrong count
 * and whether the letter is found in one live record, never the values of the last render.
 */
export default function FindTheKeyActivity({ level, band, kit }: ActivityProps<KeyLevel>) {
  const [index, setIndex] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [pressed, setPressed] = useState<string | null>(null);
  const [found, setFound] = useState(false);
  const card = useRef<HTMLButtonElement>(null);
  const live = useRef({ index, wrong, found });
  const letter = level.letters[index];
  if (letter === undefined) throw new RangeError('A find-the-key level has at least one letter.');
  const name = letterNames[letter];
  const os = usePlatformOs();
  const face = useKeyboardFace(os === 'mac', letter, wrong);

  // Each letter is named as it comes up.
  const prompt = [face.screen ? strings.tapLetter : strings.press, name] as const;
  useInstruction(kit, `${String(index)}-${letter}`, prompt);
  const still = useStillHint(kit, band, prompt, `${String(index)}-${letter}`);

  function light(code: string): void {
    setPressed(code);
    kit.scope.setTimeout(() => setPressed((current) => (current === code ? null : current)), PRESSED_MS);
  }

  function onStroke(stroke: Stroke): void {
    const { index: at, wrong: wrongSoFar, found: done } = live.current;
    if (done || stroke.repeat || stroke.char === null || stroke.char.trim() === '') return;
    light(stroke.code);
    stroke.preventDefault();
    const want = level.letters[at];
    if (want === undefined) return;
    if (stroke.char.toLowerCase() !== want) {
      const count = wrongSoFar + 1;
      live.current = { ...live.current, wrong: count };
      setWrong(count);
      const typed = stroke.char.toLowerCase();
      const typedName = isLetter(typed) ? letterNames[typed] : undefined;
      kit.feedback.wrong({
        at: card.current ?? undefined,
        ...(typedName === undefined ? {} : { say: typedName }),
      });
      if (count === WRONG_BEFORE_HELP && level.help !== 'key') kit.hint();
      return;
    }
    live.current = { ...live.current, found: true };
    setFound(true);
    kit.feedback.correct({ at: card.current ?? undefined });
    kit.scope.setTimeout(() => {
      if (at + 1 >= level.letters.length) {
        kit.roundComplete();
        return;
      }
      live.current = { index: at + 1, wrong: 0, found: false };
      setIndex(at + 1);
      setWrong(0);
      setFound(false);
    }, NEXT_LETTER_MS);
  }

  useTyping(kit, onStroke);

  const target = face.layout.placeOf(letter)?.code;
  const showKey = level.help === 'key' || wrong >= WRONG_BEFORE_HELP || found || still;
  const marks: Record<string, KeyMark> = {};
  if (showKey && target !== undefined) marks[target] = 'target';
  if (pressed !== null) marks[pressed] = 'pressed';

  return (
    <div className='findkey-stage' data-letter={letter} data-found={found}>
      <div className='findkey-scene'>
        <button
          ref={card}
          type='button'
          className='findkey-card'
          onPointerEnter={() => void kit.speakLabel(name)}
          onFocus={() => void kit.speakLabel(name)}
          onClick={() => void kit.speak(name)}
        >
          <span className='findkey-upper'>{t(name).toUpperCase()}</span>
          <span className='findkey-lower' aria-hidden='true'>
            {t(name)}
          </span>
        </button>
      </div>
      <ActivityKeyboard
        className='findkey-keyboard'
        face={face}
        keys='letters'
        label={t(emojiNames.keyboard)}
        kit={kit}
        onStroke={onStroke}
        marks={marks}
        rowHint={level.help === 'row' && !showKey && target !== undefined ? rowOf(target) : null}
      />
    </div>
  );
}
