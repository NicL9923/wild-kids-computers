import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { PictureRound } from '../../ChoiceButtons.tsx';
import { partName } from '../../strings.ts';
import { BodyPicture } from '../../pictures.tsx';
import '../../myBody.css';
import type { InsideLevel } from './level.ts';
import { prompts, strings } from './strings.ts';

/** Symbols for the parts inside the body. The voice says the job, and the child taps the part. */
export default function InsideYourBodyActivity({ level, kit }: ActivityProps<InsideLevel>) {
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
