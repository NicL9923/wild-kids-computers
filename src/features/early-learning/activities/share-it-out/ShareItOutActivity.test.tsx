// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { generateLevel, MAX_SHARE_DIFFICULTY, shareKey } from './level.ts';
import ShareItOutActivity from './ShareItOutActivity.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

const isStoppedEarly = (level: ReturnType<typeof generateLevel>, pair: (typeof level.pairs)[number]) =>
  pair.each * level.groups + pair.left === level.total && pair.left >= level.groups;

function findShareLevel(wantStopped: boolean) {
  for (let seed = 1; seed < 200; seed += 1) {
    const level = generateLevel(seed, 5, 'band-9-12');
    const right = shareKey({ each: level.answer, left: level.left });
    const choice = level.pairs.find((pair) => shareKey(pair) !== right && isStoppedEarly(level, pair) === wantStopped);
    if (choice !== undefined) return { level, choice };
  }
  throw new Error(`No round found for stoppedEarly=${String(wantStopped)}`);
}

describe('the division on screen', () => {
  it('is true once answered, with what is left over, and matches what is said', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const level = generateLevel(seed, MAX_SHARE_DIFFICULTY, 'band-9-12');
      const fake = createFakeKit();
      const { container } = render(<ShareItOutActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />);
      const answer = [...container.querySelectorAll<HTMLButtonElement>('[data-tried]')].find(
        (button) => button.dataset['choice'] === shareKey({ each: level.answer, left: level.left }),
      );
      if (answer === undefined) throw new Error('No right answer on screen');
      fireEvent.click(answer);
      act(() => fake.scheduler.advance(60_000));
      const sentence = [...(container.querySelector('.math-sentence')?.querySelectorAll('span') ?? [])]
        .filter((span) => span.children.length === 0)
        .map((span) => span.textContent);
      expect(sentence).toEqual([
        String(level.total),
        '÷',
        String(level.groups),
        '=',
        String(level.answer),
        String(level.left),
        strings.leftOver.text,
      ]);
      const said = fake.calls.flatMap((call) => (call.call === 'say' ? call.ids : []));
      expect(said).toEqual(expect.arrayContaining([numberHandle(level.left).id, strings.leftOver.id]));
      cleanup();
    }
  });

  it('tells the child when a wrong sharing left enough to share again, and not for other mistakes', () => {
    const stopped = findShareLevel(true);
    const fakeStopped = createFakeKit();
    const stoppedView = render(
      <ShareItOutActivity level={stopped.level} band={asLookBand('band-9-12')} kit={fakeStopped.kit} />,
    );
    const stoppedBtn = stoppedView.container.querySelector<HTMLButtonElement>(
      `[data-choice="${shareKey(stopped.choice)}"]`,
    );
    if (stoppedBtn === null) throw new Error('Missing stopped-early button');
    fireEvent.click(stoppedBtn);
    const stoppedSaid = fakeStopped.calls.flatMap((call) => (call.call === 'say' ? call.ids : []));
    expect(stoppedSaid).toEqual(
      expect.arrayContaining([
        numberHandle(stopped.choice.each).id,
        numberHandle(stopped.choice.left).id,
        strings.shareAgain.id,
      ]),
    );
    expect(fakeStopped.calls).toContainEqual({
      call: 'instruction',
      ids: [
        strings.share.id,
        numberHandle(stopped.level.total).id,
        strings.onto.id,
        numberHandle(stopped.level.groups).id,
        strings.plates.id,
        strings.andLeft.id,
      ],
    });
    cleanup();

    const other = findShareLevel(false);
    const fakeOther = createFakeKit();
    const otherView = render(
      <ShareItOutActivity level={other.level} band={asLookBand('band-9-12')} kit={fakeOther.kit} />,
    );
    const otherBtn = otherView.container.querySelector<HTMLButtonElement>(`[data-choice="${shareKey(other.choice)}"]`);
    if (otherBtn === null) throw new Error('Missing wrong button');
    fireEvent.click(otherBtn);
    const otherSaid = fakeOther.calls.flatMap((call) => (call.call === 'say' ? call.ids : []));
    expect(otherSaid).toEqual(
      expect.arrayContaining([numberHandle(other.choice.each).id, numberHandle(other.choice.left).id]),
    );
    expect(otherSaid).not.toContain(strings.shareAgain.id);
  });
});
