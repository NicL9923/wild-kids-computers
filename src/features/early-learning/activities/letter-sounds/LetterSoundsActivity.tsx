import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { WORDS } from '../first-sound/words.ts';
import { firstLetter } from '../first-sound/level.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { letterName, letterSound } from '../../reading/alphabet.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import type { LetterSoundsLevel } from './level.ts';
import { strings } from './strings.ts';
import '../../reading/reading.css';

/**
 * A big speaker that says the sound, and a row of letters. Each letter says its name when the
 * pointer rests on it, which helps a child who knows names but not yet sounds. A wrong letter
 * says its own name and sound, so the child hears the difference, and the round goes on.
 */
export default function LetterSoundsActivity({ level, kit }: ActivityProps<LetterSoundsLevel>) {
  const sound = letterSound(level.answer);
  useRoundInstruction(kit, [strings.instruction, sound], [strings.instruction]);
  // A word that starts with the sound shows why the letter is right. A few letters have none.
  const example = WORDS.find((word) => firstLetter(word) === level.answer);
  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [letterName(level.answer), sound],
    onWrong: (letter) => [letterName(letter), letterSound(letter)],
    explain: [[letterName(level.answer), sound], ...(example === undefined ? [] : [[sound, emojiNames[example]]])],
  });

  return (
    <div className='rd-stage' data-answer={level.answer}>
      <div className='rd-prompt'>
        <button
          type='button'
          className='rd-listen'
          data-control='hear'
          aria-label={t(strings.hearAgain)}
          onClick={() => void kit.speak(sound)}
        >
          <Emoji id='speaker' decorative />
        </button>
        {example !== undefined && round.explaining === 1 && (
          <span className='rd-shown rd-explain' data-explain>
            <Emoji id={example} />
          </span>
        )}
      </div>
      <ChoiceRow
        items={level.choices.map((letter) => ({ key: letter, content: letter, say: [letterName(letter)] }))}
        round={round}
        kit={kit}
        label={t(strings.letters)}
        kind='letter'
      />
    </div>
  );
}
