import type { ActivityProps } from '../../../../activityShell/kit.ts';
import type { Puzzle } from '../../engine/puzzle.ts';
import type { RobotWork } from '../../savedWork.ts';
import { RobotPainter } from '../../screen/RobotPainter.tsx';
import { steps } from './level.ts';

/** One puzzle of this tier on the robot painter screen. The kit moves on when the child chooses. */
export default function RobotFirstStepsActivity({ level, band, kit }: ActivityProps<Puzzle, RobotWork>) {
  const index = steps.findIndex((step) => step.id === level.id);
  const nextPuzzle = index >= 0 ? (steps[index + 1] ?? null) : null;
  return <RobotPainter mode={{ kind: 'puzzle', puzzle: level }} nextPuzzle={nextPuzzle} band={band} kit={kit} />;
}
