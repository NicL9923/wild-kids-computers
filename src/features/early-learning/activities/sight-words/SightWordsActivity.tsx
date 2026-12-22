import { isLetter, letterName } from '../../reading/alphabet.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import type { SightWordsLevel } from './level.ts';
import { strings, wordHandle } from './strings.ts';
import '../../reading/reading.css';

/**
 * A speaker that says the word, and the written words to pick from. Reading the word is the
 * goal, so the words stay quiet under the pointer. A wrong word says itself, so every try reads
 * a word out loud, and the round goes on.
 */
export default function SightWordsActivity({ level, kit }: ActivityProps<SightWordsLevel>) {
  const word = wordHandle(level.answer);
  useRoundInstruction(kit, [strings.instruction, word], [strings.instruction]);
  const spelled = t(word).toLowerCase().split('').filter(isLetter);
  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [word],
    onWrong: (choice) => [wordHandle(choice)],
    // Spells the word, then says it.
    explain: [...spelled.map((letter) => [letterName(letter)]), [word]],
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
                .map((letter, index) => (
                  // A word's letters repeat, so the position is each letter's identity.
                  <span key={index} data-lit={round.explaining === index}>
                    {letter}
                  </span>
                ))}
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
