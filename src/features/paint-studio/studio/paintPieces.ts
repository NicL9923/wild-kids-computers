import { brushTips, paintTools } from '../../../registry/paint.ts';

export function toolById(id: string) {
  const tool = paintTools.find((item) => item.id === id);
  // Unreachable while the registry test passes: the engine registers all seven tools.
  if (tool === undefined) throw new Error(`The paint tool "${id}" is missing.`);
  return tool;
}

export function defaultTip() {
  const first = brushTips[0];
  // Unreachable while the registry test passes: the engine registers twelve tips.
  if (first === undefined) throw new Error('No brush tips are registered.');
  return first;
}
