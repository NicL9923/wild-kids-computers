// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { clickCarry, spreadTargets } from '../../../../activityShell/testing/carry.ts';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { asLookBand } from '../../../../core/bands.ts';
import { PREDICT_ANSWER } from './chains.ts';
import { generateLevel, type FoodChainLevel, MAX_PAST_DIFFICULTY } from './level.ts';
import MeadowFoodChainActivity from './MeadowFoodChainActivity.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

const levels = Array.from({ length: MAX_PAST_DIFFICULTY }, (_, index) => ({
  difficulty: index + 1,
  level: generateLevel(5, index + 1, 'band-9-12'),
}));

function open(level: FoodChainLevel) {
  const fake = createFakeKit({ lookBand: 'band-9-12' });
  const { container } = render(<MeadowFoodChainActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />);
  spreadTargets(container, '[data-chain-slot]');
  const calls = (name: string) => fake.calls.filter(({ call }) => call === name);
  /** Lets the spoken lines end and the pause after them pass. */
  const wait = () =>
    act(async () => {
      for (let turn = 0; turn < 5; turn += 1) {
        await Promise.resolve();
        fake.scheduler.advance(10_000);
      }
    });
  const carry = (link: string, slot: number) =>
    clickCarry(container, `[data-link="${link}"]`, `[data-chain-slot="${String(slot)}"]`);
  return { container, calls, carry, wait };
}

const chains = levels.filter(({ level }) => level.slip === null);
const slips = levels.filter(({ level }) => level.slip !== null);

describe('MeadowFoodChainActivity', () => {
  it('has both kinds of round', () => {
    expect(chains.length).toBeGreaterThan(0);
    expect(slips.length).toBeGreaterThan(0);
  });

  it('keeps a living thing out of a place it does not belong', () => {
    const [chain] = chains;
    if (chain === undefined) throw new Error('No chain level');
    const { level } = chain;
    const { container, calls, carry } = open(level);
    const last = level.links.length - 1;
    const link = level.links[last];
    if (link === undefined) throw new Error('An empty chain');
    carry(link, last - 1);
    expect(calls('wrong')).toHaveLength(1);
    expect(container.querySelector(`[data-placed-link="${link}"]`)).toBeNull();
    expect(container.querySelector(`[data-link="${link}"]`)).not.toBeNull();
  });

  it.each(chains)(
    'builds the chain, then asks what changes when a link goes, at level $difficulty',
    async ({ level }) => {
      const { container, calls, carry, wait } = open(level);
      level.links.forEach((link, index) => {
        if (!(level.anchorFirst && index === 0)) carry(link, index);
      });
      await wait();
      expect(calls('wrong')).toHaveLength(0);
      expect(container.querySelector('[data-phase="predict"]')).not.toBeNull();
      expect(container.querySelectorAll('[data-removed="true"]')).toHaveLength(1);

      const right = strings[`${level.chainId}-${PREDICT_ANSWER}`].text;
      const button = [...container.querySelectorAll('button')].find((each) => each.textContent === right);
      if (button === undefined) throw new Error('The answer is not offered');
      fireEvent.click(button);
      await wait();
      expect(calls('correct').length).toBeGreaterThan(0);
      expect(calls('round-complete')).toHaveLength(1);
    },
  );

  it.each(slips)('lets a child find the slip in the chain and fix it at level $difficulty', async ({ level }) => {
    const { container, calls, wait } = open(level);
    const pressUntil = (selector: string, done: string) => {
      for (const button of container.querySelectorAll(selector)) {
        if (container.querySelector(done) === null) fireEvent.click(button);
      }
      expect(container.querySelector(done)).not.toBeNull();
    };
    pressUntil('[data-slip-step]', '[data-slip-phase="fix"]');
    pressUntil('[data-slip-fix]', '[data-slip-fixed="true"]');
    await wait();
    expect(calls('round-complete')).toHaveLength(1);
  });
});
