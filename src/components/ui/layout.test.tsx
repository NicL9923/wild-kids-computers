// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Avatar } from './Avatar.tsx';
import { AVATAR_IDS } from './avatars.ts';
import { CalmPanel } from './CalmPanel.tsx';
import { HomeMap, type HomeMapPlace } from './HomeMap.tsx';
import { areaPicture, HOME_PLACE_IDS, HOME_PLACES, type HomePlaceId } from './homePlaces.ts';
import { PagedGrid } from './PagedGrid.tsx';
import { INTERFACE_ICON_NAMES } from './interfaceIcons.ts';
import { PROFILE_COLOR_IDS, PROFILE_COLORS } from './profileColors.ts';
import { ProfileColorMark } from './ProfileColorMark.tsx';
import { Screen } from './Screen.tsx';

afterEach(cleanup);

const placesWith = (
  onSelect: (id: HomePlaceId) => void,
  ids: readonly HomePlaceId[] = HOME_PLACE_IDS,
): HomeMapPlace[] => ids.map((id) => ({ id, label: `Go to ${id}`, onSelect: () => onSelect(id) }));

const artFiles = (folder: string) =>
  readdirSync(path.resolve(import.meta.dirname, '../../../assets/art', folder))
    .filter((name) => name.endsWith('.svg'))
    .map((name) => name.replace(/\.svg$/, ''))
    .toSorted();

describe('Screen', () => {
  it('keeps the exit, instruction, and end slots in their places even when some are empty', () => {
    render(
      <Screen end={<button type='button'>Sound</button>}>
        <p>game</p>
      </Screen>,
    );
    const slots = [...document.querySelectorAll('header [data-slot]')].map((slot) => slot.getAttribute('data-slot'));
    expect(slots).toEqual(['exit', 'instruction', 'end']);
    const end = document.querySelector('[data-slot="end"]');
    expect(end?.contains(screen.getByRole('button', { name: 'Sound' }))).toBe(true);
    expect(screen.getByRole('main').textContent).toBe('game');
  });
});

describe('HomeMap', () => {
  it('gives every area a named button that opens that area', () => {
    const onSelect = vi.fn<(id: HomePlaceId) => void>();
    render(<HomeMap label='The meadow' places={placesWith(onSelect)} />);
    const map = screen.getByRole('navigation', { name: 'The meadow' });
    const buttons = within(map).getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual(HOME_PLACE_IDS.map((id) => `Go to ${id}`));
    fireEvent.click(within(map).getByRole('button', { name: 'Go to robot-painter' }));
    expect(onSelect).toHaveBeenCalledWith('robot-painter');
  });

  it('renders only the filtered list of places passed in', () => {
    const onSelect = vi.fn<(id: HomePlaceId) => void>();
    render(<HomeMap label='The meadow' places={placesWith(onSelect, ['paint-studio', 'robot-painter'])} />);
    const map = screen.getByRole('navigation', { name: 'The meadow' });
    expect(
      within(map)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Go to paint-studio', 'Go to robot-painter']);
  });

  it('overrides a place picture when provided', () => {
    const onSelect = vi.fn<(id: HomePlaceId) => void>();
    const places = placesWith(onSelect).map((item) =>
      item.id === 'early-learning' ? { ...item, picture: areaPicture('early-learning', 'band-9-12') } : item,
    );
    render(<HomeMap label='The meadow' places={places} />);
    expect(areaPicture('early-learning', 'band-9-12')).not.toBe(areaPicture('early-learning', 'band-3-5'));
    expect(areaPicture('early-learning', 'band-13-17')).toBe(areaPicture('early-learning', 'band-9-12'));
    const img = screen.getByRole('button', { name: 'Go to early-learning' }).querySelector('img');
    expect(img?.getAttribute('src')).toBe(areaPicture('early-learning', 'band-9-12'));
  });

  it('keeps every place inside the layout area, so no window shape cuts one off', () => {
    const width = 0.2125; // .wk-home-place width as a fraction of the layout area
    for (const { left, top } of Object.values(HOME_PLACES)) {
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left + width).toBeLessThanOrEqual(1);
      expect(top).toBeGreaterThanOrEqual(0.15); // below the top bar's controls
      // A place is square plus its label; the layout area is 16:10, so its height is width * 1.6.
      expect(top + width * 1.6 + 0.04).toBeLessThanOrEqual(1);
    }
  });
});

describe('CalmPanel', () => {
  it('shows a heading and its actions, and no other text', () => {
    render(
      <CalmPanel
        picture='finish'
        heading='All done.'
        actions={
          <>
            <button type='button'>Play again</button>
            <button type='button'>Go back</button>
          </>
        }
      />,
    );
    screen.getByRole('heading', { level: 1, name: 'All done.' });
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Play again', 'Go back']);
    expect(screen.getByRole('main').textContent).toBe('All done.Play againGo back');
  });
});

describe('Avatar', () => {
  it('names the animal when given a label', () => {
    render(<Avatar avatarId='owl' label='Owl' />);
    expect(screen.getByRole('img', { name: 'Owl' }).closest('[data-avatar]')?.getAttribute('data-avatar')).toBe('owl');
  });

  it('shows the first avatar for an id this build does not know, instead of a broken picture', () => {
    const { container } = render(<Avatar avatarId='dragon' />);
    expect(container.querySelector('[data-avatar]')?.getAttribute('data-avatar')).toBe('fox');
  });
});

describe('ProfileColorMark', () => {
  it('is named when labelled and hidden from screen readers when not', () => {
    const { rerender, container } = render(<ProfileColorMark colorId='lake' label='Lake' />);
    expect(screen.getByRole('img', { name: 'Lake' }).getAttribute('data-shape')).toBe('square');
    rerender(<ProfileColorMark colorId='lake' />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows the first color for an id this build does not know', () => {
    const { container } = render(<ProfileColorMark colorId='plaid' />);
    expect(container.querySelector('svg')?.getAttribute('data-color')).toBe('sun');
  });
});

describe('PagedGrid edge arrows', () => {
  it('uses edge labels and calls edge handlers at the start and end of a grid', () => {
    const onBack = vi.fn<() => void>();
    const onNext = vi.fn<() => void>();
    render(
      <PagedGrid
        items={[{ key: 'one', content: <span>One</span> }]}
        anchor='one'
        onAnchorChange={() => {}}
        reserveArrows
        back={{ label: 'Page before', edge: { label: 'Letters', onTurn: onBack } }}
        next={{ label: 'Next page', edge: { label: 'Shapes and body', onTurn: onNext } }}
      />,
    );
    const back = screen.getByRole('button', { name: 'Letters' });
    const next = screen.getByRole('button', { name: 'Shapes and body' });
    expect(back.getAttribute('aria-disabled')).toBe('false');
    expect(next.getAttribute('aria-disabled')).toBe('false');
    fireEvent.click(back);
    fireEvent.click(next);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});

describe('art sets', () => {
  it('gives each profile color its own shape, so no two colors depend on color alone', () => {
    const shapes = PROFILE_COLOR_IDS.map((id) => PROFILE_COLORS[id]);
    expect(new Set(shapes).size).toBe(shapes.length);
  });

  it.each([
    { folder: 'avatars', ids: AVATAR_IDS },
    { folder: 'interface', ids: INTERFACE_ICON_NAMES },
    { folder: 'home', ids: [...HOME_PLACE_IDS, 'early-learning-older', 'meadow'] },
  ])('uses every file in assets/art/$folder, so no art sits unused or missing', ({ folder, ids }) => {
    expect(artFiles(folder)).toEqual([...ids].toSorted());
  });
});
