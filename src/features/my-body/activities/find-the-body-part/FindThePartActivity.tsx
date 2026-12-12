import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { PictureRound } from '../../ChoiceButtons.tsx';
import { partName } from '../../strings.ts';
import { BodyPicture } from '../../pictures.tsx';
import '../../myBody.css';
import type { FindLevel } from './level.ts';
import { prompts, strings } from './strings.ts';

/** Big pictures of body parts. The voice names one, and the child taps that picture. */
export default function FindThePartActivity({ level, kit }: ActivityProps<FindLevel>) {
  return (
    <PictureRound
      prompt={prompts[level.answer]}
      answer={level.answer}
      choices={level.choices.map((id) => ({
        id,
        name: t(partName(id)),
        say: partName(id),
        picture: <BodyPicture id={id} tone={level.tone} />,
      }))}
      kit={kit}
      label={t(strings.choices)}
    />
  );
}
