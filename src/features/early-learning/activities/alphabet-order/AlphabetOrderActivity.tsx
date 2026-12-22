import { useEffect, useRef, useState } from 'react';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { strings as feedback } from '../../../../core/strings/shared/feedback.ts';
import { letterName, type Letter } from '../../reading/alphabet.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { ANSWER_PAUSE_MS, TRIES_BEFORE_HINT } from '../../choice/rules.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import '../../choice/choice.css';
import '../../reading/reading.css';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import type { AlphabetOrderLevel } from './level.ts';
import { strings } from './strings.ts';

/**
 * Two kinds of round. "What comes next" shows a run of letters and an empty box after it, and
 * says the run out loud. "Put in order" has a row of empty boxes and the letters below them: the
 * child clicks the letter that comes first, then the next, and each one moves up into its box.
 */
export default function AlphabetOrderActivity({ level, kit }: ActivityProps<AlphabetOrderLevel>) {
  return level.mode === 'next' ? (
    <NextLetter run={level.run} answer={level.answer} choices={level.choices} kit={kit} />
  ) : (
    <PutInOrder letters={level.letters} shuffled={level.shuffled} kit={kit} />
  );
}

function NextLetter({
  run,
  answer,
  choices,
  kit,
}: {
  run: readonly Letter[];
  answer: Letter;
  choices: readonly Letter[];
  kit: ActivityKit;
}) {
  const names = run.map(letterName);
  useRoundInstruction(kit, [strings.whatComesNext, ...names]);
  const round = useChoiceRound(kit, {
    choices: choices.length,
    answer,
    onRight: [...names, letterName(answer)],
    onWrong: (letter) => [letterName(letter)],
    // Says the run through to the missing letter.
    explain: [...names, letterName(answer)].map((handle) => [handle]),
  });

  return (
    <div className='rd-stage' data-mode='next'>
      <div className='rd-prompt'>
        <ol className='rd-slots rd-sequence' aria-label={t(strings.sequence)}>
          {run.map((letter, index) => (
            <li key={letter} className='rd-shown' data-shown={letter} data-lit={round.explaining === index}>
              {letter}
            </li>
          ))}
          <li className='rd-slot' data-filled={round.answered} data-gap data-lit={round.explaining === run.length}>
            {round.answered || round.explaining === run.length ? answer : null}
          </li>
        </ol>
      </div>
      <ChoiceRow
        items={choices.map((letter) => ({ key: letter, content: letter, say: [letterName(letter)] }))}
        round={round}
        kit={kit}
        label={t(strings.letters)}
        kind='letter'
      />
    </div>
  );
}

function PutInOrder({
  letters,
  shuffled,
  kit,
}: {
  letters: readonly Letter[];
  shuffled: readonly Letter[];
  kit: ActivityKit;
}) {
  useRoundInstruction(kit, [strings.putInOrder]);
  const [placed, setPlaced] = useState(0);
  // Wrong tries since the last right one. The hint is for the letter the child is looking for now.
  const [tries, setTries] = useState(0);
  const done = placed === letters.length;
  const wanted = letters[placed];
  const hinted = !done && tries >= TRIES_BEFORE_HINT;
  const pool = useRef<HTMLFieldSetElement | null>(null);

  // A placed letter leaves the row. When it had focus, focus moves to the first letter left, so
  // a keyboard player carries on from there.
  useEffect(() => {
    if (placed === 0 || done) return;
    if (document.activeElement === null || document.activeElement === document.body) {
      pool.current?.querySelector('button')?.focus();
    }
  }, [placed, done]);

  function choose(letter: Letter, element: HTMLElement): void {
    if (done || letters.indexOf(letter) < placed) return;
    if (letter === wanted) {
      const next = placed + 1;
      setPlaced(next);
      setTries(0);
      kit.feedback.correct({ at: element });
      if (next === letters.length) {
        void kit.speakSequence(letters.map(letterName));
        kit.scope.setTimeout(() => kit.roundComplete(), ANSWER_PAUSE_MS);
      } else {
        void kit.speak(letterName(letter));
      }
      return;
    }
    const nextTries = tries + 1;
    setTries(nextTries);
    kit.feedback.wrong({ at: element });
    if (nextTries === TRIES_BEFORE_HINT) kit.hint(feedback.hereItIs);
    else void kit.speakSequence([letterName(letter), feedback.tryAnother]);
  }

  return (
    <div className='rd-stage' data-mode='order'>
      <div className='rd-prompt'>
        <ol className='rd-slots' aria-label={t(strings.sequence)}>
          {letters.map((letter, index) => (
            <li key={letter} className='rd-slot' data-slot={index} data-filled={index < placed}>
              {index < placed ? letter : null}
            </li>
          ))}
        </ol>
      </div>
      <fieldset ref={pool} className='el-choices' data-kind='letter' aria-label={t(strings.letters)}>
        {shuffled.map((letter) => {
          const isPlaced = letters.indexOf(letter) < placed;
          return isPlaced ? (
            <span key={letter} className='rd-tile-home' data-placed={letter} />
          ) : (
            <button
              key={letter}
              type='button'
              className='el-choice'
              data-choice={letter}
              data-hint={hinted && letter === wanted}
              onPointerEnter={() => void kit.speak(letterName(letter))}
              onFocus={() => void kit.speak(letterName(letter))}
              onClick={(event) => choose(letter, event.currentTarget)}
            >
              {letter}
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
