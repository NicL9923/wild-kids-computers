import '../../choice/choice.css';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { graphemeSound, soundStepsOfWord } from '../../reading/phonics.ts';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import type { MissingLetterLevel } from './level.ts';
import { strings } from './strings.ts';
import '../../reading/reading.css';

/**
 * A picture that says its word, the word with an empty box for one sound tile (including digraphs
 * sh, ch, th, ck), and tiles that say their sounds under the pointer, so a child can sound the
 * word out. The right tile fills the box and the word is said again.
 */
export default function MissingLetterActivity({ level, kit }: ActivityProps<MissingLetterLevel>) {
  const word = emojiNames[level.word];
  const { answer } = level;
  const prompt = answer.length > 1 ? strings.tileInstruction : strings.instruction;
  useRoundInstruction(kit, [prompt, word], [prompt]);
  const soundSteps = soundStepsOfWord(level.letters.join(''));
  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer,
    onRight: [graphemeSound(answer), word],
    onWrong: (tile) => [graphemeSound(tile)],
    // Goes through the word sound by sound (collapsing doubled consonants such as ll in bell), then says it whole.
    explain: [...soundSteps.map((step) => [step.sound]), [word]],
  });

  const litIndices = round.explaining === null ? null : (soundSteps[round.explaining]?.indices ?? []);
  const revealedThrough =
    round.explaining === null
      ? -1
      : round.explaining >= soundSteps.length
        ? level.letters.length
        : Math.max(-1, ...(soundSteps[round.explaining]?.indices ?? []));

  return (
    <div className='rd-stage' data-word={level.word} data-crowded={level.letters.length > 5}>
      <div className='rd-prompt'>
        <button
          type='button'
          className='rd-listen rd-picture-button'
          data-control='hear'
          aria-label={t(word)}
          onClick={() => void kit.speak(word)}
        >
          <Emoji id={level.word} decorative />
        </button>
        <ol className='rd-slots' aria-label={t(strings.word)}>
          {level.letters.map((letter, index) =>
            index === level.gap ? (
              // A word's tiles can repeat, so the position is each box's identity.
              <li
                key={index}
                className='rd-slot'
                data-gap
                data-filled={round.answered}
                data-lit={litIndices?.includes(index) ?? false}
              >
                {round.answered || revealedThrough >= index ? letter : null}
              </li>
            ) : (
              <li key={index} className='rd-shown' data-shown={letter} data-lit={litIndices?.includes(index) ?? false}>
                {letter}
              </li>
            ),
          )}
        </ol>
      </div>
      <ChoiceRow
        items={level.choices.map((letter) => ({ key: letter, content: letter, say: [graphemeSound(letter)] }))}
        round={round}
        kit={kit}
        label={t(answer.length > 1 ? strings.tiles : strings.letters)}
        kind='letter'
      />
    </div>
  );
}
