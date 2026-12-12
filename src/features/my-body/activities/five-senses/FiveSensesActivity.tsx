import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { PictureRound } from '../../ChoiceButtons.tsx';
import { partName } from '../../strings.ts';
import { SENSE_CUE } from '../../parts.ts';
import { BodyPicture } from '../../pictures.tsx';
import '../../myBody.css';
import type { SensesLevel } from './level.ts';
import { prompts, strings } from './strings.ts';

/**
 * A picture of something to sense, such as the sun or a drum, and the body parts to choose from.
 * The question says the sense and not the part.
 */
export default function FiveSensesActivity({ level, kit }: ActivityProps<SensesLevel>) {
  return (
    <PictureRound
      prompt={prompts[level.sense]}
      answer={level.answer}
      choices={level.choices.map((id) => ({
        id,
        name: t(partName(id)),
        say: partName(id),
        picture: <BodyPicture id={id} tone={level.tone} />,
      }))}
      kit={kit}
      label={t(strings.choices)}
      cue={<BodyPicture id={SENSE_CUE[level.sense]} />}
    />
  );
}
