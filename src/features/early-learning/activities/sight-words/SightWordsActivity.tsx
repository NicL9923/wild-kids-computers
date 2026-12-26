import { isLetter, letterName, letterSound } from '../../reading/alphabet.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import type { SightWordsLevel } from './level.ts';
import { strings, wordHandle } from './strings.ts';
import { SOUNDABLE_WORDS, TRICKY_PARTS } from './words.ts';
import '../../reading/reading.css';

/**
 * A speaker that says the word, and the written words to pick from. Reading the word is the
 * goal, so the words stay quiet under the pointer. A wrong word says itself, so every try reads
 * a word out loud, and the round goes on. When the tries run out, regular words sound out each
 * letter, irregular words underline their tricky letters, and other words spell by name.
 */
export default function SightWordsActivity({ level, kit }: ActivityProps<SightWordsLevel>) {
  const word = wordHandle(level.answer);
  useRoundInstruction(kit, [strings.instruction, word], [strings.instruction]);
  const spelled = t(word).toLowerCase().split('').filter(isLetter);
  const tricky = TRICKY_PARTS[level.answer];
  const soundable = SOUNDABLE_WORDS.has(level.answer);
  const explain =
    tricky !== undefined
      ? [[strings.trickyPart], [word]]
      : soundable
        ? [...spelled.map((letter) => [letterSound(letter)]), [word]]
        : [...spelled.map((letter) => [letterName(letter)]), [word]];
  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [word],
    onWrong: (choice) => [wordHandle(choice)],
    explain,
  });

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
              {t(word)
                .split('')
                .map((letter, index) => {
                  const isTricky = tricky?.includes(index) ?? false;
                  const isLit = tricky !== undefined ? round.explaining === 0 && isTricky : round.explaining === index;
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
