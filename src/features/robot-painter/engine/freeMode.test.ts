import { describe, expect, it } from 'vitest';
import { BANDS, visualBand } from '../../../core/bands.ts';
import { puzzlesForTier } from '../../../registry/robotPuzzles.ts';
import { FREE_MODES } from './freeMode.ts';
import { insideCanvas } from './geometry.ts';
import { runProgram } from './interpreter.ts';
import { draft, type Block, type Definition } from './program.ts';
import { buildProgram } from './validate.ts';
import { TIER_BANDS, TIERS } from './puzzle.ts';
import { offers, type ToolboxItem } from './toolbox.ts';

/** Every block a toolbox item lets the child place. */
function blocksOf(item: ToolboxItem): (Block | Definition)[] {
  const id = 'x';
  switch (item.kind) {
    case 'forward':
      return item.distances.map((distance) => ({ id, kind: 'forward', distance }));
    case 'forward-size':
      return [{ id, kind: 'forward-size' }];
    case 'set-size':
      return item.values.map((value) => ({ id, kind: 'set-size', value }));
    case 'change-size':
      return item.deltas.map((delta) => ({ id, kind: 'change-size', delta }));
    case 'turn':
      return item.angles.map((angle) => ({ id, kind: 'turn', direction: item.direction, angle }));
    case 'repeat':
      return [{ id, kind: 'repeat', count: 2, body: [] }];
    case 'repeat-until':
      return [{ id, kind: 'repeat-until', condition: item.condition, body: [] }];
    case 'if':
      return [{ id, kind: 'if', condition: item.condition, body: [] }];
    case 'if-else':
      return [{ id, kind: 'if-else', condition: item.condition, body: [], elseBody: [] }];
    case 'define':
      return [
        { id, kind: 'define', name: 'box', body: [] },
        { id, kind: 'call', name: 'box' },
      ];
    case 'color':
    case 'move':
    case 'pen-down':
    case 'pen-up':
      return [{ id, ...item }];
  }
}

describe('free mode', () => {
  it.each(BANDS)('starts the robot on the canvas for %s', (band) => {
    const { world } = FREE_MODES[visualBand(band)];
    expect(insideCanvas(world.start, world.canvas)).toBe(true);
  });

  it.each(TIERS)('offers in free mode every block the %s puzzles taught', (tier) => {
    const free = FREE_MODES[visualBand(TIER_BANDS[tier])].toolbox;
    const taught = puzzlesForTier(tier).flatMap((puzzle) => puzzle.toolbox.flatMap(blocksOf));
    expect(taught.filter((block) => !offers(free, block))).toEqual([]);
  });

  it.each(BANDS)('draws a line with the first move in %s, so the pen starts down', (band) => {
    const { world } = FREE_MODES[visualBand(band)];
    const first = world.start.y > 0 ? draft.up() : draft.down();
    expect(runProgram(buildProgram([first]), world).segments).toHaveLength(1);
  });

  it('has only the youngest band press arrows that run at once', () => {
    expect(BANDS.map((band) => FREE_MODES[visualBand(band)].style)).toEqual(['direct', 'build', 'build', 'build']);
  });

  it('lets the youngest band press arrows that run at once', () => {
    expect(FREE_MODES['band-3-5'].style).toBe('direct');
    expect(FREE_MODES['band-3-5'].toolbox.every((item) => item.kind === 'move' || item.kind === 'color')).toBe(true);
  });

  it('offers if and events in band-6-8 and if-else, repeat-until, and events in band-9-12', () => {
    expect(FREE_MODES['band-6-8'].allowEvents).toBe(true);
    expect(FREE_MODES['band-6-8'].toolbox.some((item) => item.kind === 'if')).toBe(true);
    expect(FREE_MODES['band-9-12'].allowEvents).toBe(true);
    expect(FREE_MODES['band-9-12'].toolbox.some((item) => item.kind === 'if-else')).toBe(true);
    expect(FREE_MODES['band-9-12'].toolbox.some((item) => item.kind === 'repeat-until')).toBe(true);
  });
});
