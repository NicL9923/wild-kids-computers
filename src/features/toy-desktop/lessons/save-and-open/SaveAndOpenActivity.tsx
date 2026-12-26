import { useMemo } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { useInputKind } from '../../../computer-skills/shared/inputKind.ts';
import { LessonDesktop } from '../harness/LessonDesktop.tsx';
import type { SaveOpenLevel } from './level.ts';
import { saveOpenSteps } from './steps.ts';

/** Saves a note with a name, closes the notepad, and opens the note again. */
export default function SaveAndOpenActivity({ level, band, kit }: ActivityProps<SaveOpenLevel>) {
  const { touch } = useInputKind();
  const steps = useMemo(() => saveOpenSteps(level, touch), [level, touch]);
  return <LessonDesktop level={level} band={band} kit={kit} steps={steps} />;
}
