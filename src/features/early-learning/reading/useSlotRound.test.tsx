// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../activityShell/testing/fakeKit.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../core/strings/shared/index.ts';
import { slotId, useSlotRound, type SlotRound } from './useSlotRound.ts';

afterEach(cleanup);

type TileId = 'tile-a' | 'tile-b';
const TILES = [
  { id: 'tile-a' as const, value: 'a' },
  { id: 'tile-b' as const, value: 'b' },
];
const ANSWERS = ['a', 'b'];

function Board({
  kit,
  onRound,
  targetName,
}: {
  kit: Parameters<typeof useSlotRound>[0];
  onRound: (round: SlotRound<TileId>) => void;
  targetName?: ((slotIndex: number) => SpokenHandle | readonly SpokenHandle[]) | undefined;
}) {
  const round = useSlotRound<TileId>(kit, {
    tiles: TILES,
    answers: ANSWERS,
    onPlaced: () => [feedback.allDone],
    onDone: [feedback.youDidIt],
    onMiss: () => [],
    ...(targetName !== undefined ? { targetName } : {}),
  });
  onRound(round);
  const placed = new Set(round.filled);
  return (
    <div>
      {ANSWERS.map((_, index) => (
        <div key={slotId(index)} {...round.carry.target(slotId(index))}>
          {slotId(index)}
        </div>
      ))}
      <fieldset ref={round.attachTileRow}>
        {TILES.filter((tile) => !placed.has(tile.id)).map((tile) => (
          <button key={tile.id} type='button' {...round.carry.item(tile.id)}>
            {tile.id}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

function placeWithKeys(tile: TileId, steps: number): void {
  const element = screen.getByText(tile);
  fireEvent.keyDown(element, { key: 'Enter' });
  for (let step = 0; step < steps; step++) fireEvent.keyDown(element, { key: 'ArrowRight' });
  fireEvent.keyDown(element, { key: 'Enter' });
}

function setup(targetName?: (slotIndex: number) => SpokenHandle | readonly SpokenHandle[]) {
  const fake = createFakeKit();
  const seen: { round: SlotRound<TileId> | null } = { round: null };
  render(
    <Board
      kit={fake.kit}
      {...(targetName !== undefined ? { targetName } : {})}
      onRound={(round) => {
        seen.round = round;
      }}
    />,
  );
  return {
    fake,
    filled: () => seen.round?.filled ?? [],
    done: () => seen.round?.done ?? false,
    hint: () => seen.round?.hint ?? null,
  };
}

describe('useSlotRound rapid keyboard drops', () => {
  it('fills two slots dropped before the screen draws and finishes the round', () => {
    const { fake, filled, done } = setup();
    act(() => {
      // Each Enter picks up onto the first empty slot, advancing from slot-0 to slot-1.
      placeWithKeys('tile-a', 0);
      placeWithKeys('tile-b', 0);
    });
    expect(fake.calls.filter((call) => call.call === 'wrong')).toEqual([]);
    expect(fake.calls.filter((call) => call.call === 'correct')).toHaveLength(1);
    expect(filled()).toEqual(['tile-a', 'tile-b']);
    expect(done()).toBe(true);
  });

  it('counts both misses dropped before the screen draws, and shows the hint', () => {
    const { fake, hint } = setup();
    act(() => {
      // One arrow from slot-0 is slot-1, which rejects tile-a.
      placeWithKeys('tile-a', 1);
      placeWithKeys('tile-a', 1);
    });
    expect(fake.calls.filter((call) => call.call === 'wrong')).toHaveLength(2);
    expect(fake.calls.filter((call) => call.call === 'hint')).toEqual([{ call: 'hint', say: feedback.hereItIs.id }]);
    expect(hint()).toEqual({ slot: 0, tile: 'tile-a' });
  });
});

describe('useSlotRound keyboard target announcements', () => {
  it.each([
    ['a single spoken handle', (slot: number) => numberHandle(slot + 1), [[numberHandle(1).id], [numberHandle(2).id]]],
    [
      'a spoken handle sequence',
      (slot: number) => [numberHandle(slot + 1)],
      [[numberHandle(1).id], [numberHandle(2).id]],
    ],
  ])('speaks %s as keyboard arrows move between slots', (_label, targetName, expected) => {
    const { fake } = setup(targetName);
    const tile = screen.getByText('tile-a');
    act(() => {
      fireEvent.keyDown(tile, { key: 'Enter' });
      fireEvent.keyDown(tile, { key: 'ArrowRight' });
    });
    const spoken = fake.calls.flatMap((call) => (call.call === 'say' ? [call.ids] : []));
    expect(spoken).toEqual(expected);
  });
});
