import { useMemo } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { useInputKind } from '../../../computer-skills/shared/inputKind.ts';
import { LessonDesktop } from '../harness/LessonDesktop.tsx';
import type { OneClickOrTwoLevel } from './level.ts';
import { oneClickSteps } from './steps.ts';

export default function OneClickOrTwoActivity({ level, band, kit }: ActivityProps<OneClickOrTwoLevel>) {
  const { touch } = useInputKind();
  const steps = useMemo(() => oneClickSteps(level, touch), [level, touch]);
  return <LessonDesktop level={level} band={band} kit={kit} steps={steps} />;
}
