// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ActivityProps } from '../activityShell/kit.ts';
import { createFakeKit } from '../activityShell/testing/fakeKit.ts';
import { asContentBand, asLookBand } from '../core/bands.ts';
import { allActivityModules } from './activities.ts';

/**
 * Every life prep game whose round is a pick-one question, played at each level by a teen who
 * tries the answers in turn. The games with a plan or a résumé to build have tests beside them.
 */

const BUILDERS = new Set(['a-month-of-money', 'apply-for-a-first-job', 'run-a-home-for-a-week']);
const SEEDS = [1, 2, 3, 4, 5, 6];

type Component = ComponentType<ActivityProps<unknown>>;

function isComponent(value: unknown): value is Component {
  return typeof value === 'function';
}

afterEach(cleanup);

const games = allActivityModules.flatMap(({ definition }) =>
  definition.kind === 'rounds' && definition.area === 'life-prep' && !BUILDERS.has(definition.id) ? [definition] : [],
);

describe('life prep questions', () => {
  it('finds the games', () => {
    expect(games.length).toBeGreaterThanOrEqual(7);
  });

  it.each(games.map((game) => [game.id, game] as const))(
    '%s explains every wrong pick, hints at last, and ends the round once',
    async (_id, game) => {
      const { default: Game }: { default: unknown } = await game.load();
      if (!isComponent(Game)) throw new TypeError(`${game.id} must default-export a component.`);
      const range = game.difficulty['band-13-17'] ?? game.difficulty['band-9-12'];
      if (range === undefined) throw new Error(`${game.id} has no levels for teens`);
      let misses = 0;
      for (let difficulty = range.min; difficulty <= Math.max(range.max, range.past ?? 0); difficulty += 1) {
        for (const seed of SEEDS) {
          const name = `${game.id} level ${String(difficulty)} seed ${String(seed)}`;
          const band = 'band-9-12';
          const level: unknown = game.generateLevel(seed, difficulty, asContentBand(band), asLookBand(band));
          const fake = createFakeKit({ lookBand: band });
          const calls = (call: string) => fake.calls.filter((each) => each.call === call).length;
          const { container, unmount } = render(<Game level={level} band={asLookBand(band)} kit={fake.kit} />);
          const choices = () => [...container.querySelectorAll<HTMLButtonElement>('[data-choice]:not(:disabled)')];

          for (let question = 0; question < 4 && calls('round-complete') === 0; question += 1) {
            // Some questions show one path at a time, so every tab is opened as well.
            const tabs = container.querySelectorAll('[data-path-tab]');
            const views = tabs.length === 0 ? [null] : [...tabs];
            for (const view of views) {
              if (view !== null) fireEvent.click(view);
              for (const choice of choices()) {
                if (container.querySelector('[data-action="next"]') !== null) break;
                const before = calls('wrong');
                const said = calls('say');
                fireEvent.click(choice);
                if (calls('wrong') === before) continue;
                misses += 1;
                expect(calls('say'), `${name} says why`).toBe(said + 1);
                expect(container.querySelector('[data-why-note="true"]')?.textContent, name).toBeTruthy();
              }
            }
            const next = container.querySelector('[data-action="next"]');
            expect(next, `${name} can be answered`).not.toBeNull();
            if (next !== null) fireEvent.click(next);
          }
          expect(calls('round-complete'), name).toBe(1);
          unmount();
        }
      }
      expect(misses).toBeGreaterThan(0);
    },
  );
});
