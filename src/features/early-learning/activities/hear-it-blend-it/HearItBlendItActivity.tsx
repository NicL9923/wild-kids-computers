import { useEffect, useRef, useState } from 'react';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { englishText, t } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { strings as feedback } from '../../../../core/strings/shared/feedback.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { ANSWER_PAUSE_MS, TRIES_BEFORE_HINT } from '../../choice/rules.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { CheckMark } from '../../reading/CheckMark.tsx';
import { graphemeSound, soundsOfWord } from '../../reading/phonics.ts';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import { useSpeakHighlight } from '../../useSpeakHighlight.ts';
import {
  MAX_SYLLABLE_TAPS,
  type BlendLevel,
  type HearItBlendItLevel,
  type SwapLevel,
  type SyllableLevel,
} from './level.ts';
import { strings } from './strings.ts';
import '../../reading/reading.css';
import './hearItBlendIt.css';

type HearKit = ActivityKit;

function BlendRound({ level, kit }: { level: BlendLevel; kit: HearKit }) {
  const answerWord = emojiNames[level.answer];
  const sounds = soundsOfWord(englishText(answerWord));
  const dot = useSpeakHighlight(kit);
  const { speak: speakDot, clear: clearDot } = dot;
  const interacted = useRef(false);

  useEffect(() => {
    let active = true;
    const roundSounds = soundsOfWord(englishText(emojiNames[level.answer]));
    kit.setInstruction([strings.instruction, ...roundSounds], { speak: false, shown: strings.instruction });
    kit.scope.setTimeout(() => {
      if (!active || interacted.current) return;
      void speakDot([strings.instruction, ...roundSounds], (index) => {
        if (!active || interacted.current) return null;
        const next = index - 1;
        return next >= 0 && next < roundSounds.length ? next : null;
      });
    }, 0);
    return () => {
      active = false;
    };
  }, [kit, level.answer, speakDot]);

  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [answerWord],
    onWrong: (word) => {
      interacted.current = true;
      clearDot();
      return [emojiNames[word]];
    },
    explain: [...sounds.map((sound) => [sound]), [answerWord]],
  });

  function replaySounds(): void {
    interacted.current = true;
    void speakDot(sounds, (index) => (index >= 0 && index < sounds.length ? index : null));
  }

  const litDot = round.explaining !== null && round.explaining < sounds.length ? round.explaining : dot.active;

  return (
    <div className='rd-stage hb-stage' data-mode='blend' data-answer={level.answer}>
      <div className='rd-prompt hb-prompt'>
        <button
          type='button'
          className='rd-listen'
          data-control='hear'
          aria-label={t(strings.hearAgain)}
          onClick={replaySounds}
        >
          <Emoji id='speaker' decorative />
        </button>
        <div className='hb-dots' data-blended={round.answered || round.explaining === sounds.length} aria-hidden='true'>
          {sounds.map((sound, index) => (
            <span
              key={`${sound.id}-${String(index)}`}
              className='hb-dot'
              data-dot={index}
              data-lit={litDot === index}
            />
          ))}
        </div>
      </div>
      <ChoiceRow
        items={level.choices.map((word) => ({
          key: word,
          content: <Emoji id={word} decorative />,
          name: t(emojiNames[word]),
          say: [emojiNames[word]],
        }))}
        round={round}
        kit={kit}
        label={t(strings.pictures)}
        kind='picture'
      />
    </div>
  );
}

function SyllableRound({ level, kit }: { level: SyllableLevel; kit: HearKit }) {
  const word = emojiNames[level.word];
  const [taps, setTaps] = useState(0);
  const [misses, setMisses] = useState(0);
  const [done, setDone] = useState(false);
  const hinted = !done && misses >= TRIES_BEFORE_HINT;

  useRoundInstruction(kit, [strings.syllableInstruction, word], [strings.syllableInstruction]);

  function handleTap(): void {
    if (done) return;
    kit.play('pop');
    setTaps((count) => (count >= MAX_SYLLABLE_TAPS ? 1 : count + 1));
  }

  function handleCheck(button: HTMLElement): void {
    if (done) return;
    if (taps === 0) {
      void kit.speak(strings.tapOnceFirst);
      return;
    }
    if (taps === level.syllables) {
      setDone(true);
      kit.feedback.correct({ at: button });
      void kit.speakSequence([word, numberHandle(level.syllables)]);
      kit.scope.setTimeout(() => kit.roundComplete({ choices: 3 }), ANSWER_PAUSE_MS);
      return;
    }
    const nextMisses = misses + 1;
    setMisses(nextMisses);
    kit.feedback.wrong({ at: button });
    if (nextMisses === TRIES_BEFORE_HINT) {
      kit.hint();
      setTaps(0);
      void kit.speakSequence([feedback.hereItIs, word, numberHandle(level.syllables)]);
    } else {
      setTaps(0);
      void kit.speakSequence([strings.tapCountOff, word]);
    }
  }

  return (
    <div
      className='rd-stage hb-stage hb-syllables'
      data-mode='syllables'
      data-word={level.word}
      data-syllables={level.syllables}
      data-taps={taps}
      data-done={done}
    >
      <div className='rd-prompt hb-prompt'>
        <button
          type='button'
          className='rd-listen rd-picture-button'
          data-control='hear'
          aria-label={t(strings.hearWordAgain)}
          onClick={() => void kit.speak(word)}
        >
          <Emoji id={level.word} decorative />
        </button>
        <div className='hb-dots' data-blended={done} aria-hidden='true'>
          {Array.from({ length: MAX_SYLLABLE_TAPS }, (_, index) => (
            <span
              key={index}
              className='hb-dot'
              data-dot={index}
              data-lit={index < taps}
              data-hint-dot={hinted && index < level.syllables}
            />
          ))}
        </div>
      </div>
      <div className='hb-beat-controls'>
        <button
          type='button'
          className='hb-beat-button'
          data-action='tap'
          data-hint={hinted && taps < level.syllables}
          disabled={done}
          aria-label={t(strings.tapBeat)}
          onClick={handleTap}
        >
          <Emoji id='clapping-hands' decorative />
        </button>
        <button
          type='button'
          className='hb-beat-button hb-check-button'
          data-action='check'
          data-hint={hinted && taps === level.syllables}
          disabled={done}
          aria-label={t(strings.checkBeats)}
          onClick={(event) => handleCheck(event.currentTarget)}
        >
          <CheckMark className='hb-check-icon' />
        </button>
      </div>
    </div>
  );
}

function SwapRound({ level, kit }: { level: SwapLevel; kit: HearKit }) {
  const fromWord = emojiNames[level.from];
  const answerWord = emojiNames[level.answer];
  const oldCue = graphemeSound(level.oldSound);
  const newCue = graphemeSound(level.newSound);
  const swapCue = [strings.swapStart, fromWord, strings.swapChange, oldCue, strings.swapTo, newCue];

  useRoundInstruction(kit, [strings.swapInstruction, ...swapCue], [strings.swapInstruction]);

  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [answerWord],
    onWrong: (word) => [emojiNames[word]],
    explain: [[fromWord, strings.swapChange, oldCue, strings.swapTo, newCue, answerWord]],
  });

  return (
    <div className='rd-stage hb-stage' data-mode='swap' data-from={level.from} data-answer={level.answer}>
      <div className='rd-prompt hb-swap-prompt'>
        <button
          type='button'
          className='rd-listen rd-picture-button'
          data-control='hear'
          aria-label={t(strings.hearAgain)}
          onClick={() => void kit.speakSequence(swapCue)}
        >
          <Emoji id={level.from} decorative />
        </button>
        <svg className='hb-swap-arrow' viewBox='0 0 32 32' aria-hidden='true' focusable='false'>
          <path
            d='M5 16h20m-7-7 7 7-7 7'
            fill='none'
            stroke='currentColor'
            strokeWidth='3.5'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
        </svg>
        <button
          type='button'
          className='rd-listen'
          data-control='hear-swap'
          aria-label={t(strings.hearAgain)}
          onClick={() => void kit.speakSequence(swapCue)}
        >
          <Emoji id='speaker' decorative />
        </button>
      </div>
      <ChoiceRow
        items={level.choices.map((word) => ({
          key: word,
          content: <Emoji id={word} decorative />,
          name: t(emojiNames[word]),
          say: [emojiNames[word]],
        }))}
        round={round}
        kit={kit}
        label={t(strings.pictures)}
        kind='picture'
      />
    </div>
  );
}

/**
 * Spoken phonemic awareness: blend sounds into a word, tap once per syllable beat, or swap one
 * spoken sound to make a new word. Zero reading is required.
 */
export default function HearItBlendItActivity({ level, kit }: ActivityProps<HearItBlendItLevel>) {
  switch (level.mode) {
    case 'blend':
      return <BlendRound level={level} kit={kit} />;
    case 'syllables':
      return <SyllableRound level={level} kit={kit} />;
    case 'swap':
      return <SwapRound level={level} kit={kit} />;
  }
}
