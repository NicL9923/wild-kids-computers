import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { englishText, t } from '../../../../core/strings/defineStrings.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { graphemesOf, soundStepsOfWord } from '../../reading/phonics.ts';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import type { SightWordsLevel } from './level.ts';
import { strings, wordHandle } from './strings.ts';
import { SOUNDABLE_WORDS, TRICKY_PARTS } from './words.ts';
import '../../reading/reading.css';

/**
 * A speaker that says the word, and the written words to pick from. Reading the word is the
 * goal, so the words stay quiet under the pointer. A wrong word says itself, so every try reads
 * a word out loud, and the round goes on. When the tries run out, decodable words sound out by
 * grapheme chunk (digraphs, vowel teams, final-e, and r-controlled) and irregular words highlight
 * their tricky letters. No word falls back to spelling by letter names.
 */
export default function SightWordsActivity({ level, kit }: ActivityProps<SightWordsLevel>) {
  const word = wordHandle(level.answer);
  useRoundInstruction(kit, [strings.instruction, word], [strings.instruction]);
  const tricky = TRICKY_PARTS[level.answer];
  const soundable = SOUNDABLE_WORDS.has(level.answer) && tricky === undefined;
  const wordText = englishText(word).toLowerCase();
  const graphemes = soundable ? graphemesOf(wordText) : [];
  const soundSteps = soundable ? soundStepsOfWord(wordText) : [];

  const explain =
    tricky !== undefined ? [[strings.trickyPart], [word]] : [...soundSteps.map((step) => [step.sound]), [word]];

  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [word],
    onWrong: (choice) => [wordHandle(choice)],
    explain,
  });

  const litGraphemeIndices =
    soundable && round.explaining !== null ? (soundSteps[round.explaining]?.indices ?? []) : [];

  return (
    <div className='rd-stage' data-answer={level.answer}>
      <div className='rd-prompt'>
        <button
          type='button'
          className='rd-listen'
          data-control='hear'
          aria-label={t(strings.hearAgain)}
          onClick={() => void kit.speak(word)}
        >
          <Emoji id='speaker' decorative />
        </button>
        {round.explaining !== null && (
          <span className='rd-shown rd-explain' data-explain>
            <span>
              {soundable
                ? graphemes.map((chunk, index) => (
                    // A word's graphemes can repeat, so the position is each chunk's identity.
                    <span key={index} data-lit={litGraphemeIndices.includes(index)} data-tricky={false}>
                      {chunk}
                    </span>
                  ))
                : t(word)
                    .split('')
                    .map((letter, index) => {
                      const isTricky = tricky?.includes(index) ?? false;
                      const isLit = round.explaining === 0 && isTricky;
                      return (
                        // A word's letters repeat, so the position is each letter's identity.
                        <span key={index} data-lit={isLit} data-tricky={isTricky}>
                          {letter}
                        </span>
                      );
                    })}
            </span>
          </span>
        )}
      </div>
      <ChoiceRow
        items={level.choices.map((choice) => ({ key: choice, content: t(wordHandle(choice)) }))}
        round={round}
        kit={kit}
        label={t(strings.words)}
        kind='word'
      />
    </div>
  );
}
