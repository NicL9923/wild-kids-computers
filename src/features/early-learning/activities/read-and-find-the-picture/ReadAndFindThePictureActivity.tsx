import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { sceneKey, type ReadAndFindThePictureLevel } from './level.ts';
import { SceneCard } from './SceneCard.tsx';
import { sceneSentenceText, sceneSpeech, strings } from './strings.ts';
import '../../reading/reading.css';
import './readAndFindThePicture.css';

/**
 * Displays a short sentence in print without reading it aloud automatically, and 3 or 4 scenes
 * that differ by one word. A speaker button reads the sentence only when asked; choices stay
 * quiet under the pointer so reading leads to meaning.
 */
export default function ReadAndFindThePictureActivity({ level, kit }: ActivityProps<ReadAndFindThePictureLevel>) {
  const sentence = sceneSentenceText(level.answer);
  const spoken = sceneSpeech(level.answer);
  const answer = sceneKey(level.answer);

  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer,
    onRight: spoken,
    onWrong: (key) => {
      const picked = level.choices.find((each) => sceneKey(each) === key);
      return picked === undefined ? [] : sceneSpeech(picked);
    },
    explain: [spoken],
  });

  return (
    <div className='rd-stage rfp-stage' data-sentence={answer} data-count={level.choices.length}>
      <div className='rd-prompt rfp-prompt'>
        <button
          type='button'
          className='rd-listen rfp-read-button'
          data-control='hear'
          aria-label={t(strings.readIt)}
          onClick={() => void kit.speakSequence(spoken)}
        >
          <Emoji id='speaker' decorative />
        </button>
        <p className='rfp-sentence' data-read-sentence>
          {sentence}
        </p>
      </div>
      <ChoiceRow
        items={level.choices.map((scene) => ({
          key: sceneKey(scene),
          content: <SceneCard scene={scene} />,
          name: sceneSentenceText(scene),
        }))}
        round={round}
        kit={kit}
        label={t(strings.scenes)}
        kind='picture'
      />
    </div>
  );
}
