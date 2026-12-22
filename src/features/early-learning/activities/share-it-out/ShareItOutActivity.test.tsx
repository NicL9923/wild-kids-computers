// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { generateLevel, MAX_SHARE_DIFFICULTY, shareKey } from './level.ts';
import ShareItOutActivity from './ShareItOutActivity.tsx';
import { strings } from './strings.ts';

afterEach(cleanup);

describe('the division on screen', () => {
  it('is true once answered, with what is left over, and matches what is said', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const level = generateLevel(seed, MAX_SHARE_DIFFICULTY, 'band-9-12');
      const fake = createFakeKit();
      const { container } = render(<ShareItOutActivity level={level} band='band-9-12' kit={fake.kit} />);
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
});
