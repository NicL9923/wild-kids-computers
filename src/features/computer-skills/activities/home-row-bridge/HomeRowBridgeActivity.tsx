import { useLayoutEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, feedback } from '../../../../core/strings/shared/index.ts';
import { usePlatformOs } from '../../../toy-desktop/desktop/usePlatformOs.ts';
import { afterSpeech } from '../../../toy-desktop/lessons/harness/afterSpeech.ts';
import { ActivityKeyboard, useKeyboardFace } from '../../shared/ActivityKeyboard.tsx';
import { readBoardLayout } from '../../shared/boardLayout.ts';
import { useInstruction } from '../../shared/instruction.ts';
import type { KeyMark } from '../../shared/KeyboardPicture.tsx';
import { US_LAYOUT } from '../../shared/layouts.ts';
import { useTyping, type Stroke } from '../../shared/stroke.ts';
import { Hands } from '../typing-course/Hands.tsx';
import { fingerFor, type Finger } from '../typing-course/lessons.ts';
import { WORD_DONE_PAUSE_MS, type HomeRowLevel } from './level.ts';
import { strings } from './strings.ts';
import './homeRowBridge.css';

const WRONG_BEFORE_HELP = 2;
const PRESSED_MS = 300;
export const REST_READY_PAUSE_MS = 700;

const FINGER_LABELS: Readonly<Record<Finger, SpokenHandle>> = {
  'left-little': strings.leftLittle,
  'left-ring': strings.leftRing,
  'left-middle': strings.leftMiddle,
  'left-pointer': strings.leftPointer,
  'right-pointer': strings.rightPointer,
  'right-middle': strings.rightMiddle,
  'right-ring': strings.rightRing,
  'right-little': strings.rightLittle,
  thumb: strings.thumb,
};

interface TypingPlace {
  readonly phase: 'rest' | 'type';
  readonly restedF: boolean;
  readonly restedJ: boolean;
  readonly wordIndex: number;
  readonly typed: number;
  readonly wrong: number;
  readonly between: boolean;
}

/**
 * Home-row bridge for ages 6 to 8: feels the bumps on F and J, then types short home-row words
 * with the finger guide and tinted keyboard. Never shows speed, time, or scores.
 */
export default function HomeRowBridgeActivity({ level, kit }: ActivityProps<HomeRowLevel>) {
  const os = usePlatformOs();
  const [place, setPlace] = useState<TypingPlace>(() => ({
    phase: level.restFirst ? 'rest' : 'type',
    restedF: false,
    restedJ: false,
    wordIndex: 0,
    typed: 0,
    wrong: 0,
    between: false,
  }));
  const [capsLock, setCapsLock] = useState(false);
  const [pressed, setPressed] = useState<string | null>(null);
  const area = useRef<HTMLFieldSetElement>(null);
  const live = useRef<TypingPlace>(place);

  const currentKey = level.words[place.wordIndex];
  const currentWord = currentKey === undefined ? '' : t(strings[currentKey]);
  const chars = Array.from(currentWord);
  const want = place.phase === 'type' && !place.between ? chars[place.typed] : undefined;
  const face = useKeyboardFace(os === 'mac', want, place.wrong);

  const promptSpeech: readonly SpokenHandle[] =
    place.phase === 'rest'
      ? [face.screen ? strings.restWarmupTouch : strings.restWarmup]
      : level.lookAtScreen
        ? [strings.lookAtScreen]
        : [face.screen ? strings.instructionTouch : strings.instruction];

  useInstruction(kit, place.phase, promptSpeech);

  useLayoutEffect(() => {
    area.current?.focus();
  }, []);

  function move(next: TypingPlace): void {
    live.current = next;
    setPlace(next);
  }

  function light(code: string): void {
    setPressed(code);
    kit.scope.setTimeout(() => setPressed((current) => (current === code ? null : current)), PRESSED_MS);
  }

  function onStroke(stroke: Stroke): void {
    const now = live.current;
    if (now.between || stroke.repeat) return;
    if (stroke.key === 'CapsLock') {
      setCapsLock(stroke.capsLock);
      return;
    }
    if (stroke.char === null) return;
    stroke.preventDefault();
    light(stroke.code);
    setCapsLock(stroke.capsLock);

    if (now.phase === 'rest') {
      const lower = stroke.char.toLowerCase();
      if (lower !== 'f' && lower !== 'j') {
        const wrong = now.wrong + 1;
        move({ ...now, wrong });
        if (wrong === WRONG_BEFORE_HELP) {
          kit.hint(now.restedF ? strings.rightPointer : strings.leftPointer);
        }
        return;
      }
      const nextF = now.restedF || lower === 'f';
      const nextJ = now.restedJ || lower === 'j';
      kit.play('pop');
      if (nextF && nextJ) {
        move({ ...now, restedF: true, restedJ: true, wrong: 0, between: true });
        kit.feedback.correct({ at: area.current ?? undefined });
        afterSpeech(kit, strings.restReady, REST_READY_PAUSE_MS, () => {
          move({ ...live.current, phase: 'type', between: false, wrong: 0 });
        });
      } else {
        move({ ...now, restedF: nextF, restedJ: nextJ, wrong: 0 });
      }
      return;
    }

    const wordKey = level.words[now.wordIndex];
    if (wordKey === undefined) return;
    const wordText = t(strings[wordKey]);
    const targetChars = Array.from(wordText);
    const expected = targetChars[now.typed];
    if (expected === undefined) return;

    if (stroke.capsLock && stroke.char.toLowerCase() === expected && stroke.char !== expected) {
      kit.hint(strings.capsLock);
      return;
    }

    if (stroke.char !== expected) {
      const wrong = now.wrong + 1;
      const keys = stroke.fromScreen ? US_LAYOUT : readBoardLayout(os === 'mac');
      const at = keys.placeOf(expected);
      move({ ...now, wrong });
      kit.feedback.wrong({ at: area.current ?? undefined, silent: true });
      if (wrong === WRONG_BEFORE_HELP) {
        kit.hint(FINGER_LABELS[fingerFor(expected, at?.code)]);
      }
      return;
    }

    kit.play('pop');
    const nextTyped = now.typed + 1;
    if (nextTyped < targetChars.length) {
      move({ ...now, typed: nextTyped, wrong: 0 });
      return;
    }

    const lastWord = now.wordIndex + 1 >= level.words.length;
    move({ ...now, typed: nextTyped, wrong: 0, between: true });
    kit.feedback.correct({ at: area.current ?? undefined });
    afterSpeech(kit, lastWord ? feedback.youDidIt : strings.wordDone, WORD_DONE_PAUSE_MS, () => {
      if (lastWord) {
        kit.roundComplete();
        return;
      }
      move({
        ...live.current,
        wordIndex: now.wordIndex + 1,
        typed: 0,
        wrong: 0,
        between: false,
      });
    });
  }

  useTyping(kit, onStroke);

  const fingers: Finger[] = [];
  const marks: Record<string, KeyMark> = {};
  if (place.phase === 'rest') {
    if (!place.restedF) {
      fingers.push('left-pointer');
      marks.KeyF = 'target';
    }
    if (!place.restedJ) {
      fingers.push('right-pointer');
      marks.KeyJ = 'target';
    }
  } else if (want !== undefined) {
    const at = face.layout.placeOf(want);
    fingers.push(fingerFor(want, at?.code));
    if (at !== null) marks[at.code] = 'target';
  }
  if (capsLock) marks.CapsLock = 'target';
  if (pressed !== null) marks[pressed] = 'pressed';

  return (
    <div
      className='hrb-stage'
      data-phase={place.phase}
      data-word-index={place.wordIndex}
      data-typed={place.typed}
      data-resting={place.between}
      data-caps-lock={capsLock}
    >
      <div className='hrb-layout'>
        <div className='hrb-top'>
          <fieldset
            className='hrb-word'
            ref={area}
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- typing area takes focus so Space types instead of activating a shell button
            tabIndex={0}
            data-waiting={place.wrong > 0}
          >
            <legend className='wk-visually-hidden'>{t(strings.wordArea)}</legend>
            {place.phase === 'rest' ? (
              <div className='hrb-rest-badges'>
                <span className='hrb-rest-badge' data-key-check='f' data-checked={place.restedF}>
                  {t(strings.restBadgeF)}
                </span>
                <span className='hrb-rest-badge' data-key-check='j' data-checked={place.restedJ}>
                  {t(strings.restBadgeJ)}
                </span>
              </div>
            ) : (
              chars.map((char, index) => {
                const state = index < place.typed ? 'typed' : index === place.typed ? 'next' : 'waiting';
                return (
                  <span key={index} className='hrb-char' data-state={state} data-space={char === ' '}>
                    {char}
                  </span>
                );
              })
            )}
          </fieldset>

          <div className='hrb-pages' aria-hidden='true'>
            {level.words.map((wordKey, index) => (
              <span
                key={wordKey}
                className='hrb-page'
                data-current={place.phase === 'type' && index === place.wordIndex}
                data-done={place.phase === 'type' && index < place.wordIndex}
              />
            ))}
          </div>
        </div>

        <figure className='hrb-hands-figure'>
          <Hands active={fingers} />
          <figcaption className='hrb-finger-name'>
            {fingers.map((finger) => t(FINGER_LABELS[finger])).join(', ')}
          </figcaption>
        </figure>

        <ActivityKeyboard
          className='hrb-keyboard'
          face={face}
          keys='typing'
          label={t(emojiNames.keyboard)}
          kit={kit}
          onStroke={onStroke}
          marks={marks}
        />
      </div>
    </div>
  );
}
