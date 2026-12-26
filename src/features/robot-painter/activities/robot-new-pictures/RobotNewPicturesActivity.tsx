import type { ActivityProps } from '../../../../activityShell/kit.ts';
import type { Puzzle } from '../../engine/puzzle.ts';
import type { RobotWork } from '../../savedWork.ts';
import { RobotPainter } from '../../screen/RobotPainter.tsx';

export default function RobotNewPicturesActivity({ level, band, kit }: ActivityProps<Puzzle, RobotWork>) {
  return (
    <RobotPainter
      mode={{ kind: 'puzzle', puzzle: level }}
      band={band}
      isRound
      workKey={`round:${level.id}`}
      kit={kit}
    />
  );
}
