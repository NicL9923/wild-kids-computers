import { defineActivity } from '../../../../core/activityKit/defineActivity.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { generateLevel, type WorkshopLevel } from './level.ts';
import { STEPS, type ShortcutId, type WorkshopStep } from './steps.ts';
import { strings } from './strings.ts';

const SHORTCUT_NAMES: Readonly<Record<ShortcutId, (typeof strings)['nameCopy']>> = {
  'select-all': strings.nameSelectAll,
  copy: strings.nameCopy,
  cut: strings.nameCut,
  paste: strings.namePaste,
  undo: strings.nameUndo,
  save: strings.nameSave,
};

export default defineActivity<WorkshopLevel, never, WorkshopStep>({
  id: 'shortcut-workshop',
  area: 'computer-skills',
  order: 200,
  bands: ['band-9-12'],
  goal: strings.goal,
  title: strings.title,
  icon: { emoji: 'scissors' },
  kind: 'sequence',
  inputs: ['keyboard', 'text-entry'],
  steps: STEPS,
  stepsDirectory: null,
  stepLabel: (step) => step.teach.map((id) => t(SHORTCUT_NAMES[id])).join(', '),
  generateLevel,
  instruction: strings.instruction,
  load: () => import('./ShortcutWorkshopActivity.tsx'),
});
