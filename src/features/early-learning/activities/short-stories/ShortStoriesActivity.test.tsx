// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { clickCarry, spreadTargets } from '../../../../activityShell/testing/carry.ts';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { asLookBand } from '../../../../core/bands.ts';
import { ANSWER, generateLevel, MAX_DIFFICULTY, type ShortStoriesLevel } from './level.ts';
import ShortStoriesActivity from './ShortStoriesActivity.tsx';
import { storyById } from './stories.ts';
import { storyHandle, strings } from './strings.ts';

afterEach(cleanup);

function open(level: ShortStoriesLevel) {
  const fake = createFakeKit({ lookBand: 'band-6-8' });
  const { container } = render(<ShortStoriesActivity level={level} band={asLookBand('band-6-8')} kit={fake.kit} />);
  const press = (selector: string) => {
    const button = container.querySelector(selector);
    if (button === null) throw new Error(`Missing ${selector}`);
    fireEvent.click(button);
  };
  const sentence = () => container.querySelector('[data-page-sentence]')?.textContent;
  const phase = () => container.querySelector('[data-phase]')?.getAttribute('data-phase');
  const calls = (name: string) => fake.calls.filter(({ call }) => call === name);
  /** Lets the spoken lines end and the pause after them pass. */
  const wait = () =>
    act(async () => {
      for (let turn = 0; turn < 5; turn += 1) {
        await Promise.resolve();
        fake.scheduler.advance(10_000);
      }
    });
  return { container, calls, phase, press, sentence, wait };
}

const pageText = (story: string, page: number) => storyHandle(`${story}-p${String(page)}`).text;

/** Turns every page and returns the sentence on each. */
function readThrough({ container, press, sentence }: ReturnType<typeof open>): (string | null | undefined)[] {
  const read = [sentence()];
  while (container.querySelector('[data-action="next-page"]') !== null) {
    press('[data-action="next-page"]');
    read.push(sentence());
  }
  return read;
}

describe('ShortStoriesActivity', () => {
  it('turns forward and back through the pages, and reads one aloud only when asked', () => {
    const level = generateLevel(1, 1, 'band-6-8');
    const view = open(level);
    expect(view.container.querySelector<HTMLButtonElement>('[data-action="prev-page"]')?.disabled).toBe(true);
    view.press('[data-action="next-page"]');
    expect(view.sentence()).toBe(pageText(level.storyId, 2));
    view.press('[data-action="prev-page"]');
    expect(view.sentence()).toBe(pageText(level.storyId, 1));
    expect(view.calls('say')).toHaveLength(0);
    view.press('[data-control="hear-page"]');
    expect(view.calls('say')).toEqual([{ call: 'say', ids: [storyHandle(`${level.storyId}-p1`).id] }]);
  });

  it.each(Array.from({ length: MAX_DIFFICULTY }, (_, index) => index + 1))(
    'goes from the book to the question at level %i, by way of the event cards when there are any',
    async (difficulty) => {
      const level = generateLevel(2, difficulty, 'band-6-8');
      const view = open(level);
      const story = storyById(level.storyId);
      expect(readThrough(view)).toEqual(story.pages.map((_, index) => pageText(story.id, index + 1)));

      if (level.cardOrder !== undefined) {
        view.press('[data-action="to-order"]');
        spreadTargets(view.container, '[data-place]');
        ['first', 'next', 'last'].forEach((card, index) =>
          clickCarry(view.container, `[data-tile="${card}"]`, `[data-place="${String(index)}"]`),
        );
        await view.wait();
      } else {
        view.press('[data-action="to-question"]');
      }
      expect(view.phase()).toBe('question');

      const answer = storyHandle(`${story.id}-${ANSWER}`).text;
      const button = [...view.container.querySelectorAll('button')].find((each) => each.textContent === answer);
      if (button === undefined) throw new Error('The answer is not offered');
      fireEvent.click(button);
      expect(view.container.textContent).toContain(storyHandle(`${story.id}-why`).text);
      await view.wait();
      // The child reads why and then moves on, so time alone never ends the round.
      expect(view.calls('round-complete')).toHaveLength(0);
      view.press('[data-action="next"]');
      expect(view.calls('round-complete')).toEqual([{ call: 'round-complete', outcome: { choices: 3 } }]);
    },
  );

  it('names the three places in order and keeps the last event out of the first place', () => {
    const level = generateLevel(2, MAX_DIFFICULTY, 'band-6-8');
    const view = open(level);
    readThrough(view);
    view.press('[data-action="to-order"]');
    expect([...view.container.querySelectorAll('.ss-slot-heading')].map((heading) => heading.textContent)).toEqual([
      strings.firstSlot.text,
      strings.nextSlot.text,
      strings.lastSlot.text,
    ]);
    spreadTargets(view.container, '[data-place]');
    clickCarry(view.container, '[data-tile="last"]', '[data-place="0"]');
    expect(view.calls('wrong')).toHaveLength(1);
    expect(view.container.querySelector('[data-tile="last"]')).not.toBeNull();
  });
});
