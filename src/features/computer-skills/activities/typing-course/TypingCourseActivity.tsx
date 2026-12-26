import { useLayoutEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Button } from '../../../../components/ui/Button.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import { usePlatformOs } from '../../../toy-desktop/desktop/usePlatformOs.ts';
import { ActivityKeyboard, useKeyboardFace } from '../../shared/ActivityKeyboard.tsx';
import { readBoardLayout } from '../../shared/boardLayout.ts';
import { useInstruction } from '../../shared/instruction.ts';
import type { KeyMark } from '../../shared/KeyboardPicture.tsx';
import { US_LAYOUT } from '../../shared/layouts.ts';
import { useTyping, type Stroke } from '../../shared/stroke.ts';
import { Hands } from './Hands.tsx';
import { fingerFor, LESSONS, LINE_DONE_PAUSE_MS, shiftFor, type Finger } from './lessons.ts';
import type { TypingLevel } from './level.ts';
import { readyForNext, reviewLine, SHIFT_MARK, updateMissed } from './review.ts';
import type { TypingState } from './state.ts';
import { FINGER_NAMES, lessonIntro } from './speech.ts';
import { strings } from './strings.ts';
import './typingCourse.css';

/** Other keys for one character before its finger is named. */
const WRONG_BEFORE_HELP = 2;
/** How long a pressed key stays lit on the picture. */
const PRESSED_MS = 300;

/** Where the child is in the lesson. */
interface Place {
  /** The line being typed, counting the review line after the lesson's own. */
  readonly line: number;
  readonly text: string;
  readonly typed: number;
  /** Other keys pressed for the next character. */
  readonly wrong: number;
  /** True while a finished line is still showing. */
  readonly between: boolean;
}

const lineOf = (line: number, text: string): Place => ({ line, text, typed: 0, wrong: 0, between: false });

/**
 * One lesson of the typing course: a few lines to type, the hands with the finger for the next
 * key, and the keyboard with each finger's keys tinted and the next key lit. A key that is not the
 * next one types nothing: the line waits, and the key that was pressed lights on the picture. A
 * lesson ends with a line made of the keys missed lately, and then the child chooses to go on or
 * to practice more. Nothing on screen counts time, speed, or mistakes.
 *
 * Keys can come faster than the screen draws, so the key handler reads and writes the place in a
 * live record, never the values of the last render.
 */
export default function TypingCourseActivity({ level, kit }: ActivityProps<TypingLevel, TypingState>) {
  const lesson = LESSONS.findIndex((entry) => entry.id === level.id);
  const os = usePlatformOs();
  const [place, setPlace] = useState<Place>(() => lineOf(0, level.lines[0] ?? ''));
  const [choice, setChoice] = useState<{ readonly ready: boolean } | null>(null);
  const [usingExtra, setUsingExtra] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [pressed, setPressed] = useState<string | null>(null);
  const area = useRef<HTMLFieldSetElement>(null);
  const live = useRef({ ...place, chosen: false, usingExtra: false });
  /** What the lesson's keys have shown so far, and the current line's part of it. */
  const tally = useRef({ right: 0, wrong: 0, missed: new Array<string>(), forgiven: new Array<string>() });
  const activeLines = usingExtra ? level.extraLines : level.lines;
  const chars = Array.from(place.text);
  const want = choice === null ? chars[place.typed] : undefined;
  const face = useKeyboardFace(os === 'mac', want, place.wrong);
  const lineCount = Math.max(activeLines.length, place.line + 1);
  const firstLessonBeforeType = lesson === 0 && place.line === 0 && place.typed === 0;
  const lessonSpeech = firstLessonBeforeType
    ? [face.screen ? strings.homeRowTouch : strings.instruction]
    : lesson > 0
      ? [strings.homeRowAgain, ...lessonIntro(level, face.screen)]
      : lessonIntro(level, face.screen);

  useInstruction(
    kit,
    choice === null ? 'lesson' : 'choice',
    choice === null ? lessonSpeech : [choice.ready ? strings.lessonDone : strings.lessonShaky],
  );

  // The line takes focus, so Space types a space instead of pressing a button.
  useLayoutEffect(() => {
    if (choice === null) area.current?.focus();
  }, [choice]);

  function move(next: Place): void {
    live.current = { ...next, chosen: false, usingExtra: live.current.usingExtra };
    setPlace(next);
  }

  function light(code: string): void {
    setPressed(code);
    kit.scope.setTimeout(() => setPressed((current) => (current === code ? null : current)), PRESSED_MS);
  }

  /** Ends the line: keeps what was missed, then shows the next line or the choice. */
  function finishLine(filled: Place): void {
    const { missed, forgiven } = tally.current;
    const history = updateMissed(kit.state.value.missed, missed, forgiven);
    kit.state.update(() => ({ missed: history }));
    kit.recordPractice();
    tally.current = { ...tally.current, missed: [], forgiven: [] };
    move({ ...filled, between: true });
    kit.feedback.correct({ at: area.current ?? undefined, say: strings.lineDone });

    const currentLines = live.current.usingExtra ? level.extraLines : level.lines;
    const next = filled.line + 1;
    const review = next === currentLines.length ? reviewLine(history, lesson) : null;
    const text = currentLines[next] ?? review;
    if (text !== null && text !== undefined) {
      kit.scope.setTimeout(() => move(lineOf(next, text)), LINE_DONE_PAUSE_MS);
      return;
    }
    // The next lesson is open now, whichever the child chooses.
    kit.stepSolved();
    kit.scope.setTimeout(
      () => setChoice({ ready: readyForNext(tally.current.right, tally.current.wrong) }),
      LINE_DONE_PAUSE_MS,
    );
  }

  function onStroke(stroke: Stroke): void {
    const now = live.current;
    const char = Array.from(now.text)[now.typed];
    if (now.between || char === undefined || stroke.repeat) return;
    if (stroke.key === 'CapsLock') {
      setCapsLock(stroke.capsLock);
      return;
    }
    if (stroke.char === null) return;
    stroke.preventDefault();
    light(stroke.code);
    setCapsLock(stroke.capsLock);
    const capital = char !== char.toLowerCase();
    if (
      stroke.capsLock &&
      stroke.char.toLowerCase() === char.toLowerCase() &&
      (stroke.char !== char || (capital && !stroke.shiftKey))
    ) {
      kit.hint(strings.capsLock);
      return;
    }
    if (stroke.char !== char) {
      const wrong = now.wrong + 1;
      tally.current.wrong += 1;
      const keys = stroke.fromScreen ? US_LAYOUT : readBoardLayout(os === 'mac');
      const at = keys.placeOf(char);
      const withoutShift = at?.shift === true && stroke.code === at.code && !stroke.shiftKey;
      const needsShift = withoutShift || (capital && stroke.char === char.toLowerCase());
      if (wrong === 1) tally.current.missed.push(needsShift ? SHIFT_MARK : char);
      move({ ...now, wrong });
      if (needsShift && wrong === 1) kit.hint(face.screen ? strings.holdShiftTouch : strings.holdShift);
      else if (wrong === WRONG_BEFORE_HELP) kit.hint(FINGER_NAMES[fingerFor(char, at?.code)]);
      return;
    }
    tally.current.right += 1;
    // A key of the review line typed right the first time is forgiven.
    const currentLines = now.usingExtra ? level.extraLines : level.lines;
    if (now.line >= currentLines.length && now.wrong === 0) {
      tally.current.forgiven.push(capital ? SHIFT_MARK : char);
    }
    const filled = { ...now, typed: now.typed + 1, wrong: 0 };
    if (lesson === 0 && now.line === 0 && now.typed === 0) {
      kit.setInstruction(lessonIntro(level, stroke.fromScreen), { speak: false });
    }
    if (filled.typed < Array.from(now.text).length) move(filled);
    else finishLine(filled);
  }

  useTyping(kit, onStroke);

  function practiceMore(): void {
    if (live.current.chosen) return;
    const nextExtra = !live.current.usingExtra;
    const nextLines = nextExtra ? level.extraLines : level.lines;
    tally.current = { right: 0, wrong: 0, missed: [], forgiven: [] };
    live.current = { ...live.current, usingExtra: nextExtra };
    setUsingExtra(nextExtra);
    setChoice(null);
    move(lineOf(0, nextLines[0] ?? ''));
  }

  function goOn(): void {
    if (live.current.chosen) return;
    live.current.chosen = true;
    kit.roundComplete();
  }

  const fingers: Finger[] = [];
  const marks: Record<string, KeyMark> = {};
  if (want !== undefined) {
    const at = face.layout.placeOf(want);
    const finger = fingerFor(want, at?.code);
    fingers.push(finger);
    if (at !== null) marks[at.code] = 'target';
    const capital = want !== want.toLowerCase();
    if (at?.shift ?? capital) {
      const shift = shiftFor(finger);
      fingers.push(shift);
      marks[shift === 'left-little' ? 'ShiftLeft' : 'ShiftRight'] = 'target';
    }
    if (at?.alt === true) marks[os === 'mac' ? 'AltLeft' : 'AltRight'] = 'target';
  }
  if (capsLock) marks.CapsLock = 'target';
  if (pressed !== null) marks[pressed] = 'pressed';

  const last = lesson === LESSONS.length - 1;
  const speakOn = (handle: typeof strings.nextLesson) => ({
    onPointerEnter: () => void kit.speakLabel(handle),
    onFocus: () => void kit.speakLabel(handle),
  });

  return (
    <div
      className='tc-stage'
      data-lesson={level.id}
      data-line={place.line}
      data-typed={place.typed}
      data-done={choice !== null}
      data-caps-lock={capsLock}
    >
      <div className='tc-top'>
        <fieldset
          className='tc-line'
          ref={area}
          // The line is where typing goes. It takes focus so Space types a space instead of pressing
          // a shell button, and a keyboard user can come back to it with Tab.
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          data-waiting={place.wrong > 0}
        >
          <legend className='wk-visually-hidden'>{t(strings.line)}</legend>
          {chars.map((char, index) => (
            <span
              // A line repeats characters, so the place is the key.
              key={index}
              className='tc-char'
              data-state={index < place.typed ? 'typed' : index === place.typed ? 'next' : 'waiting'}
              data-space={char === ' '}
            >
              {char}
            </span>
          ))}
        </fieldset>
        <div className='tc-pages' aria-hidden='true'>
          {Array.from({ length: lineCount }, (_, index) => (
            <span key={index} className='tc-page' data-current={index === place.line} />
          ))}
        </div>
      </div>
      {choice === null ? (
        <figure className='tc-hands-figure'>
          <Hands active={fingers} />
          <figcaption className='tc-finger-name'>
            {fingers.length > 0 && fingers.map((finger) => t(FINGER_NAMES[finger])).join(', ')}
          </figcaption>
        </figure>
      ) : (
        <div className='tc-choice'>
          <Button
            variant={choice.ready ? 'primary' : 'secondary'}
            data-suggested={choice.ready}
            data-choice='next'
            onClick={goOn}
            {...speakOn(last ? strings.allDone : strings.nextLesson)}
          >
            {t(last ? strings.allDone : strings.nextLesson)}
          </Button>
          <Button
            variant={choice.ready ? 'secondary' : 'primary'}
            data-suggested={!choice.ready}
            data-choice='more'
            onClick={practiceMore}
            {...speakOn(strings.practiceMore)}
          >
            {t(strings.practiceMore)}
          </Button>
        </div>
      )}
      <ActivityKeyboard
        className='tc-keyboard'
        face={face}
        keys='typing'
        label={t(emojiNames.keyboard)}
        kit={kit}
        onStroke={onStroke}
        marks={marks}
      />
    </div>
  );
}
