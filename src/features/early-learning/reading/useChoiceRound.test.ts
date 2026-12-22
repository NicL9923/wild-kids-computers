// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../activityShell/testing/fakeKit.ts';
import { feedback, numberHandle } from '../../../core/strings/shared/index.ts';
import { useChoiceRound, type ChoiceRoundOptions } from './useChoiceRound.ts';

afterEach(cleanup);

function setup(options: Partial<ChoiceRoundOptions<number>> = {}) {
  const fake = createFakeKit();
  const onRight = [numberHandle(4)];
  const hook = renderHook(() => useChoiceRound<number>(fake.kit, 4, { onRight, ...options }));
  const choose = (choice: number) => act(() => hook.result.current.choose(choice, document.body));
  const said = () => fake.calls.flatMap((call) => (call.call === 'say' ? [call.ids] : []));
  return { fake, choose, said };
}

describe('useChoiceRound', () => {
  it('names each wrong pick, so a child who taps hears what hovering would have said', () => {
    const { fake, choose, said } = setup({ onWrong: (choice) => [numberHandle(choice)] });
    choose(3);
    choose(5);
    expect(said()).toEqual([
      [numberHandle(3).id, feedback.tryAnother.id],
      [numberHandle(5).id, feedback.tryAnother.id, feedback.hereItIs.id],
    ]);
    expect(fake.calls.filter((call) => call.call === 'hint')).toHaveLength(1);
  });

  it('says only the neutral lines when the picks have no names', () => {
    const { choose, said } = setup();
    choose(3);
    choose(5);
    expect(said()).toEqual([[feedback.tryAnother.id], [feedback.hereItIs.id]]);
  });
});
