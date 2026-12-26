import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { letterName, letterSound, shown } from '../../reading/alphabet.ts';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import type { BigAndLittleLettersLevel } from './level.ts';
import { strings } from './strings.ts';
import '../../reading/reading.css';
import './bigAndLittleLetters.css';

/**
 * A big keyboard key shows a capital letter (and speaks its name when pressed). Lowercase
 * choices stay quiet under the pointer so sight matching is the goal; a wrong pick names itself.
 */
export default function BigAndLittleLettersActivity({ level, kit }: ActivityProps<BigAndLittleLettersLevel>) {
  const name = letterName(level.answer);
  useRoundInstruction(kit, [strings.instruction, name], [strings.instructionShown]);
  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [name],
    onWrong: (letter) => [letterName(letter)],
    explain: [[name], [letterSound(level.answer)]],
  });

  return (
    <div className='rd-stage bl-stage' data-answer={level.answer}>
      <div className='rd-prompt'>
        <button
          type='button'
          className='bl-key'
          data-control='hear'
          data-capital={shown(level.answer, 'upper')}
          aria-label={t(name)}
          onClick={() => void kit.speak(name)}
        >
          <span className='bl-key-cap'>{shown(level.answer, 'upper')}</span>
        </button>
        {round.explaining !== null && (
          <span className='rd-shown rd-explain' data-explain>
            {shown(level.answer, 'upper')} {shown(level.answer, 'lower')}
          </span>
        )}
      </div>
      <ChoiceRow
        items={level.choices.map((letter) => ({ key: letter, content: shown(letter, 'lower') }))}
        round={round}
        kit={kit}
        label={t(strings.letters)}
        kind='letter'
      />
    </div>
  );
}
