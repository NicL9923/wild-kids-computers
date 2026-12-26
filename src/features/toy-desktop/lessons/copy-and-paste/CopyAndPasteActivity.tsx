import { useLayoutEffect, useMemo, useRef } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { toyClipboard } from '../../../../app/inputGuards.ts';
import { usePlatformOs } from '../../desktop/usePlatformOs.ts';
import { useInputKind } from '../../../computer-skills/shared/inputKind.ts';
import { LessonDesktop } from '../harness/LessonDesktop.tsx';
import type { CopyPasteLevel } from './level.ts';
import { copyPasteSteps } from './steps.ts';

/** Copies a number from one toy app and pastes it into the other, with the toy clipboard only. */
export default function CopyAndPasteActivity({ level, band, kit }: ActivityProps<CopyPasteLevel>) {
  // Shortcut steps name the modifier key of the child's own computer.
  const os = usePlatformOs();
  const { touch } = useInputKind();
  const steps = useMemo(() => copyPasteSteps(level, os, touch), [level, os, touch]);
  // Clear stale text from an earlier round or activity so Paste starts empty.
  const clearedFor = useRef<CopyPasteLevel | null>(null);
  useLayoutEffect(() => {
    if (clearedFor.current === level) return;
    clearedFor.current = level;
    toyClipboard.clear();
  });
  return <LessonDesktop level={level} band={band} kit={kit} steps={steps} />;
}
