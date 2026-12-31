import { useLayoutEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Button } from '../../../../components/ui/Button.tsx';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import { usePlatformOs } from '../../../toy-desktop/desktop/usePlatformOs.ts';
import { ActivityKeyboard, useKeyboardFace } from '../../shared/ActivityKeyboard.tsx';
import { readBoardLayout } from '../../shared/boardLayout.ts';
import { useInstruction } from '../../shared/instruction.ts';
import type { KeyMark } from '../../shared/KeyboardPicture.tsx';
import { US_LAYOUT } from '../../shared/layouts.ts';
import { useTyping, type Stroke } from '../../shared/stroke.ts';
import { Hands } from './Hands.tsx';
import {
  BACKSPACE,
  countSentences,
  ENTER,
  fingerFor,
  LESSONS,
  LINE_DONE_PAUSE_MS,
  shiftFor,
  type Finger,
  type FixLine,
  type WritingPrompt,
} from './lessons.ts';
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
const ENTER_SYMBOL = '↵';

/** Where the child is in the lesson. */
interface Place {
  /** The line being typed, counting the review line after the lesson's own. */
  readonly line: number;
  readonly text: string;
  readonly fix: FixLine | undefined;
  readonly eraseLeft: number;
  readonly typed: number;
  /** Other keys pressed for the next character. */
  readonly wrong: number;
  /** True while a finished line is still showing. */
  readonly between: boolean;
}

const lineOf = (line: number, text: string, fix?: FixLine): Place => ({
  line,
  text,
  fix,
  eraseLeft: fix?.erase ?? 0,
  typed: 0,
  wrong: 0,
  between: false,
});

const WRITING_PROMPTS: Readonly<Record<WritingPrompt['id'], SpokenHandle>> = {
  'pond-day': strings.writePondPrompt,
  'meadow-picnic': strings.writePicnicPrompt,
};

function OwnWordsPad({
  level,
  prompt,
  kit,
}: {
  readonly level: TypingLevel;
  readonly prompt: WritingPrompt;
  readonly kit: ActivityProps<TypingLevel, TypingState>['kit'];
}) {
  const savedInitial = kit.state.value.notes?.[level.id] ?? '';
  const [text, setText] = useState(savedInitial);
  const [savedNotice, setSavedNotice] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const padRef = useRef<HTMLTextAreaElement>(null);
  const textRef = useRef(text);
  const promptLine = WRITING_PROMPTS[prompt.id];

  useInstruction(kit, 'write', [strings.writeInstruction, promptLine]);

  useLayoutEffect(() => {
    padRef.current?.focus();
  }, []);

  function updateText(next: string): void {
    setText(next);
    textRef.current = next;
    setSavedNotice(false);
    kit.state.saveSoon(
      () => ({
        ...kit.state.value,
        notes: { ...kit.state.value.notes, [level.id]: textRef.current },
      }),
      () => setSavedNotice(true),
    );
  }

  function finishWriting(button: HTMLElement): void {
    if (finishing) return;
    if (countSentences(textRef.current) < 2) {
      void kit.speak(strings.writeMoreHint);
      padRef.current?.focus();
      return;
    }
    setFinishing(true);
    kit.state.update((current) => ({
      ...current,
      notes: { ...current.notes, [level.id]: textRef.current },
    }));
    kit.recordPractice();
    kit.stepSolved();
    kit.feedback.correct({ at: button, say: strings.writeComplete });
    kit.scope.setTimeout(() => kit.roundComplete(), LINE_DONE_PAUSE_MS);
  }

  const ready = countSentences(text) >= 2;

  return (
    <div
      className='tc-write-stage'
      data-lesson={level.id}
      data-writing='true'
      data-ready={ready}
      data-resting={finishing}
    >
      <section className='tc-scene-card' aria-label={t(promptLine)}>
        <div className='tc-scene-art' aria-hidden='true'>
          {prompt.emojis.map((id) => (
            <Emoji key={id} id={id} decorative className='tc-scene-emoji' />
          ))}
        </div>
        <button type='button' className='tc-scene-caption' onClick={() => void kit.speak(promptLine)}>
          {t(promptLine)}
        </button>
      </section>

      <section className='tc-notepad' aria-label={t(strings.notepadTitle)}>
        <div className='tc-notepad-bar'>
          <Emoji id='note' decorative className='tc-notepad-icon' />
          <span>{t(strings.notepadTitle)}</span>
          {savedNotice && <span className='tc-notepad-saved'>{t(strings.writeSaved)}</span>}
        </div>
        <textarea
          ref={padRef}
          className='tc-notepad-input'
          data-testid='tc-own-words'
          aria-label={t(strings.notepadLabel)}
          placeholder={t(strings.notepadPlaceholder)}
          spellCheck={false}
          maxLength={2000}
          value={text}
          disabled={finishing}
          onChange={(event) => updateText(event.currentTarget.value)}
        />
        <div className='tc-notepad-actions'>
          <Button
            variant='secondary'
            data-action='clear-pad'
            disabled={finishing || text.length === 0}
            onClick={() => updateText('')}
          >
            {t(strings.clearPad)}
          </Button>
          <Button
            variant='primary'
            data-action='done-writing'
            data-suggested={ready}
            disabled={finishing}
            onClick={(event) => finishWriting(event.currentTarget)}
          >
            {t(strings.doneWriting)}
          </Button>
        </div>
      </section>
    </div>
  );
}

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
export default function TypingCourseActivity(props: ActivityProps<TypingLevel, TypingState>) {
  if (props.level.writingPrompt !== undefined) {
    return <OwnWordsPad level={props.level} prompt={props.level.writingPrompt} kit={props.kit} />;
  }
  return <DrillLessonActivity {...props} />;
}

function DrillLessonActivity({ level, kit }: ActivityProps<TypingLevel, TypingState>) {
  const lesson = LESSONS.findIndex((entry) => entry.id === level.id);
  const os = usePlatformOs();
  const [place, setPlace] = useState<Place>(() => lineOf(0, level.lines[0] ?? '', level.fixLines?.[0]));
  const [choice, setChoice] = useState<{ readonly ready: boolean } | null>(null);
  const [usingExtra, setUsingExtra] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [pressed, setPressed] = useState<string | null>(null);
  const area = useRef<HTMLFieldSetElement>(null);
  const live = useRef({ ...place, chosen: false, usingExtra: false });
  /** What the lesson's keys have shown so far, and the current line's part of it. */
  const tally = useRef({ right: 0, wrong: 0, missed: new Array<string>(), forgiven: new Array<string>() });
  const activeLines = usingExtra ? level.extraLines : level.lines;
  const chars = Array.from(place.fix ? place.fix.rest : place.text);
  const want = choice === null ? (place.eraseLeft > 0 ? BACKSPACE : chars[place.typed]) : undefined;
  const isSpecialWant = want === ENTER || want === BACKSPACE;
  const needsDigits = /[0-9!]/.test(place.text) || level.id === 'digits';
  const face = useKeyboardFace(os === 'mac', isSpecialWant ? undefined : want, place.wrong);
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
    const currentFixes = live.current.usingExtra ? level.extraFixLines : level.fixLines;
    const next = filled.line + 1;
    const review = next === currentLines.length ? reviewLine(history, lesson) : null;
    const text = currentLines[next] ?? review;
    if (text !== null && text !== undefined) {
      const nextFix = next < currentLines.length ? currentFixes?.[next] : undefined;
      kit.scope.setTimeout(() => move(lineOf(next, text, nextFix)), LINE_DONE_PAUSE_MS);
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
    const targetChars = Array.from(now.fix ? now.fix.rest : now.text);
    const char = now.eraseLeft > 0 ? BACKSPACE : targetChars[now.typed];
    if (now.between || char === undefined || stroke.repeat) return;
    if (stroke.key === 'CapsLock') {
      setCapsLock(stroke.capsLock);
      return;
    }
    if (char === BACKSPACE) {
      if (stroke.key !== 'Backspace' && stroke.char === null) return;
      stroke.preventDefault();
      light(stroke.code);
      if (stroke.key !== 'Backspace') {
        const wrong = now.wrong + 1;
        tally.current.wrong += 1;
        move({ ...now, wrong });
        if (wrong === WRONG_BEFORE_HELP) kit.hint(FINGER_NAMES[fingerFor(BACKSPACE)]);
        return;
      }
      tally.current.right += 1;
      move({ ...now, eraseLeft: now.eraseLeft - 1, wrong: 0 });
      return;
    }
    if (char === ENTER) {
      if (stroke.key !== 'Enter' && stroke.char === null) return;
      stroke.preventDefault();
      light(stroke.code);
      if (stroke.key !== 'Enter') {
        const wrong = now.wrong + 1;
        tally.current.wrong += 1;
        move({ ...now, wrong });
        if (wrong === WRONG_BEFORE_HELP) kit.hint(FINGER_NAMES[fingerFor(ENTER)]);
        return;
      }
      tally.current.right += 1;
      const filled = { ...now, typed: now.typed + 1, wrong: 0 };
      if (filled.typed < targetChars.length) move(filled);
      else finishLine(filled);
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
    if (filled.typed < targetChars.length) move(filled);
    else finishLine(filled);
  }

  useTyping(kit, onStroke);

  function practiceMore(): void {
    if (live.current.chosen) return;
    const nextExtra = !live.current.usingExtra;
    const nextLines = nextExtra ? level.extraLines : level.lines;
    const nextFixes = nextExtra ? level.extraFixLines : level.fixLines;
    tally.current = { right: 0, wrong: 0, missed: [], forgiven: [] };
    live.current = { ...live.current, usingExtra: nextExtra };
    setUsingExtra(nextExtra);
    setChoice(null);
    move(lineOf(0, nextLines[0] ?? '', nextFixes?.[0]));
  }

  function goOn(): void {
    if (live.current.chosen) return;
    live.current.chosen = true;
    kit.roundComplete();
  }

  const fingers: Finger[] = [];
  const marks: Record<string, KeyMark> = {};
  if (want !== undefined) {
    const isSpecial = want === ENTER || want === BACKSPACE;
    const at = isSpecial
      ? { code: want === ENTER ? 'Enter' : 'Backspace', shift: false, alt: false }
      : face.layout.placeOf(want);
    const finger = fingerFor(want, at?.code);
    fingers.push(finger);
    if (at !== null) marks[at.code] = 'target';
    const capital = !isSpecial && want !== want.toLowerCase();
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
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- typing area takes focus so Space types instead of activating a shell button
          tabIndex={0}
          data-waiting={place.wrong > 0}
        >
          <legend className='wk-visually-hidden'>{t(strings.line)}</legend>
          {place.fix !== undefined && (
            <>
              {Array.from(place.fix.start.slice(0, place.fix.start.length - place.fix.erase)).map((char, index) => (
                <span key={`kept-${String(index)}`} className='tc-char' data-state='typed' data-space={char === ' '}>
                  {char}
                </span>
              ))}
              {Array.from(
                place.fix.start.slice(
                  place.fix.start.length - place.fix.erase,
                  place.fix.start.length - place.fix.erase + place.eraseLeft,
                ),
              ).map((char, index) => (
                <span
                  key={`erase-${String(index)}`}
                  className='tc-char'
                  data-state={index === place.eraseLeft - 1 ? 'erase-next' : 'erase'}
                >
                  {char}
                </span>
              ))}
            </>
          )}
          {chars.map((char, index) => {
            const isNext = place.eraseLeft === 0 && index === place.typed;
            const state = index < place.typed && place.eraseLeft === 0 ? 'typed' : isNext ? 'next' : 'waiting';
            if (char === ENTER) {
              return (
                <span key={index} className='tc-enter-wrap'>
                  <span className='tc-char' data-state={state} data-enter='true'>
                    {ENTER_SYMBOL}
                  </span>
                  <span className='tc-line-break' aria-hidden='true' />
                </span>
              );
            }
            return (
              <span
                // A line repeats characters, so the place is the key.
                key={index}
                className='tc-char'
                data-state={state}
                data-space={char === ' '}
              >
                {char}
              </span>
            );
          })}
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
        keys={needsDigits ? 'full' : 'typing'}
        label={t(emojiNames.keyboard)}
        kit={kit}
        onStroke={onStroke}
        marks={marks}
      />
    </div>
  );
}
