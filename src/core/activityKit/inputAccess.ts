import type { ActivityDefinition, ActivityInput } from './defineActivity.ts';

/**
 * Inputs that one-button scanning cannot drive on its own. Derived from the definition so new
 * activities are classified automatically unless they opt in or out with `oneButtonPlay`.
 */
const NON_ONE_BUTTON_INPUTS: ReadonlySet<ActivityInput> = new Set([
  'pointer-move',
  'drag',
  'double-click',
  'right-click',
  'scroll',
  'zoom',
  'text-entry',
]);

/**
 * Whether "Ignore extra clicks" lets rapid presses straight through for this activity.
 * Derived from `inputs` (with `allowQuickClicks` as the explicit override) so new typing and
 * double-click games cannot be forgotten.
 */
export function isExemptFromExtraClicks(definition: Pick<ActivityDefinition, 'inputs' | 'allowQuickClicks'>): boolean {
  if (definition.allowQuickClicks !== undefined) return definition.allowQuickClicks;
  if (definition.inputs.includes('double-click')) return true;
  if (definition.inputs.includes('text-entry')) return true;
  return definition.inputs.every((input) => input === 'keyboard');
}

/**
 * Whether one-button scanning supports this activity. Free play has open-ended tools, and any
 * activity that needs dragging, pointer-move, scrolling, zooming, double-clicking, right-clicking,
 * or text-entry is excluded unless its definition overrides it with `oneButtonPlay`.
 */
export function supportsOneButtonPlay(
  definition: Pick<ActivityDefinition, 'kind' | 'inputs' | 'oneButtonPlay'>,
): boolean {
  if (definition.oneButtonPlay !== undefined) return definition.oneButtonPlay;
  if (definition.kind === 'free') return false;
  if (definition.inputs.some((input) => NON_ONE_BUTTON_INPUTS.has(input))) return false;
  if (definition.inputs.every((input) => input === 'keyboard')) return false;
  return definition.inputs.includes('click');
}
