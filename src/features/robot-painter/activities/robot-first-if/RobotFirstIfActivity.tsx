import type { ActivityProps } from '../../../../activityShell/kit.ts';
import type { ChoicePuzzle } from '../../engine/choices.ts';
import type { RobotWork } from '../../savedWork.ts';
import { RobotChoicesScreen } from '../../screen/RobotChoicesScreen.tsx';
import { steps } from './level.ts';
import { strings } from './strings.ts';

export default function RobotFirstIfActivity(props: ActivityProps<ChoicePuzzle, RobotWork>) {
  return (
    <RobotChoicesScreen
      level={props.level}
      band={props.band}
      kit={props.kit}
      steps={steps}
      keyPrefix='first-if'
      defaultInstruction={strings.instruction}
    />
  );
}
