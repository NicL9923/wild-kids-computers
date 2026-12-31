// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import ClimbTheTallTreeActivity from './ClimbTheTallTreeActivity.tsx';
import { generateLevel } from './level.ts';
import { strings } from './strings.ts';

beforeEach(resetInputKind);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show() {
  const level = generateLevel(1, 3, 'band-6-8');
  const fake = createFakeKit();
  const view = render(<ClimbTheTallTreeActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
  const animal = (id: string) => {
    const found = view.container.querySelector<HTMLButtonElement>(`[data-perch="${id}"]`);
    if (found === null) throw new Error(`No perch ${id}`);
    return found;
  };
  const perch = (id: string | undefined) => {
    const found = level.perches.find((item) => item.id === id);
    if (found === undefined) throw new Error('No such perch');
    return found;
  };
  const found = () => view.container.querySelector('.tree-frame')?.getAttribute('data-found');
  const wrongs = () => fake.calls.filter((call) => call.call === 'wrong');
  return { level, fake, animal, perch, found, wrongs };
}

describe('climb the tall tree', () => {
  it('asks a finger to swipe', () => {
    pointerIsCoarse();
    const { level, fake, perch } = show();
    expect(fake.calls).toContainEqual({
      call: 'instruction',
      ids: [strings.swipeFind.id, emojiNames[perch(level.finds[0]).animal].id],
      speak: true,
    });
  });

  it('asks a mouse to scroll', () => {
    const { level, fake, perch } = show();
    expect(fake.calls).toContainEqual({
      call: 'instruction',
      ids: [strings.find.id, emojiNames[perch(level.finds[0]).animal].id],
      speak: true,
    });
  });

  it('does not let a held Enter click an animal again and again', () => {
    const { level, animal } = show();
    expect(fireEvent.keyDown(animal(level.finds[0] ?? ''), { key: 'Enter', repeat: true })).toBe(false);
  });

  it('does not count the second tap of a double tap against the next animal', () => {
    const { level, animal, found, wrongs } = show();
    const first = animal(level.finds[0] ?? '');
    fireEvent.click(first, { detail: 1 });
    fireEvent.click(first, { detail: 2 });
    fireEvent.click(first, { detail: 1 });
    expect(found()).toBe('1');
    expect(wrongs()).toEqual([]);
  });
});
