import { useMemo } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { useInputKind } from '../../../computer-skills/shared/inputKind.ts';
import { LessonDesktop } from '../harness/LessonDesktop.tsx';
import type { ToyWebLevel } from './level.ts';
import { toyWebSteps } from './steps.ts';

/**
 * The toy web lesson: links and Back for ages 6 to 8, tabs and address bar, then search results
 * (spotting the ad and off-topic pages) and finding a saved download for ages 9 to 12.
 */
export default function TheToyWebActivity({ level, band, kit }: ActivityProps<ToyWebLevel>) {
  const { touch } = useInputKind();
  const steps = useMemo(() => toyWebSteps(level, touch), [level, touch]);
  return <LessonDesktop level={level} band={band} kit={kit} steps={steps} />;
}
