import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { PictureRound } from '../../ChoiceButtons.tsx';
import { BodyPicture } from '../../pictures.tsx';
import '../../myBody.css';
import type { HabitsLevel } from './level.ts';
import { habitNames, prompts, strings } from './strings.ts';

/** A situation in the voice, and pictures of habits. The child taps the one that helps. */
export default function HelpYourBodyActivity({ level, kit }: ActivityProps<HabitsLevel>) {
  return (
    <PictureRound
      prompt={prompts[level.answer]}
      answer={level.answer}
      choices={level.choices.map((id) => ({
        id,
        name: t(habitNames[id]),
        say: habitNames[id],
        picture: <BodyPicture id={id} tone={level.tone} />,
      }))}
      kit={kit}
      label={t(strings.choices)}
    />
  );
}
