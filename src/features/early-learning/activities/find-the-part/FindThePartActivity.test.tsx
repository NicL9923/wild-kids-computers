// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { strings as feedback } from '../../../../core/strings/shared/feedback.ts';
import FindThePartActivity from './FindThePartActivity.tsx';
import type { FindThePartLevel } from './level.ts';
import { strings } from './strings.ts';

afterEach(cleanup);

const LEVEL: FindThePartLevel = { view: 'body', targets: ['knees', 'arms', 'head'], child: 0 };

const placesFor = (name: Parameters<typeof t>[0]) => screen.getAllByRole('button', { name: t(name) });

const hintsFor = (name: Parameters<typeof t>[0]) => placesFor(name).map((button) => button.dataset['hint']);

/** Touches the first of the places with this name. */
function touch(name: Parameters<typeof t>[0]): void {
  const [button] = placesFor(name);
  if (button === undefined) throw new Error('No such place.');
  fireEvent.click(button);
}

function play(level: FindThePartLevel = LEVEL) {
  const fake = createFakeKit();
  render(<FindThePartActivity level={level} band='band-3-5' kit={fake.kit} />);
  const wait = () => act(() => fake.scheduler.advance(5_000));
  const of = (call: string) => fake.calls.filter((each) => each.call === call);
  return { fake, wait, of };
}

describe('Find the part', () => {
  it('asks for the first part, and each next one after the last is found', () => {
    const { fake, wait, of } = play();
    expect(of('instruction')).toEqual([{ call: 'instruction', ids: [strings['ask-knees'].id] }]);

    touch(strings.knees);
    expect(fake.calls).toContainEqual({ call: 'say', ids: [feedback.yes.id, strings['that-knees'].id] });
    wait();
    expect(of('instruction').at(-1)).toEqual({ call: 'instruction', ids: [strings['ask-arms'].id] });
    touch(strings.arms);
    wait();
    expect(of('round-complete')).toHaveLength(0);
    touch(strings.head);
    wait();
    expect(of('round-complete')).toHaveLength(1);
    expect(of('wrong')).toHaveLength(0);
  });

  it('says what was touched and asks again after a wrong touch', () => {
    const { fake, of } = play();
    touch(strings.belly);
    expect(of('wrong')).toHaveLength(1);
    expect(fake.calls).toContainEqual({ call: 'say', ids: [strings['that-belly'].id, strings['ask-knees'].id] });
    expect(of('correct')).toHaveLength(0);
  });

  it('shows where the part is after two wrong touches, and counts that once as a hint', () => {
    const { of } = play();
    touch(strings.belly);
    expect(hintsFor(strings.knees)).toEqual(['false', 'false']);
    touch(strings.head);
    expect(hintsFor(strings.knees)).toEqual(['true', 'true']);
    touch(strings.belly);
    expect(of('hint')).toHaveLength(1);
  });

  it('takes a touch on a part inside the asked one, and not the other way round', () => {
    const arms = play({ view: 'body', targets: ['arms', 'head', 'feet'], child: 1 });
    touch(strings.elbows);
    expect(arms.of('correct')).toHaveLength(1);
    expect(arms.of('wrong')).toHaveLength(0);
    cleanup();

    const elbows = play({ view: 'body', targets: ['elbows', 'head', 'feet'], child: 1 });
    touch(strings.arms);
    expect(elbows.of('wrong')).toHaveLength(1);
    expect(elbows.of('correct')).toHaveLength(0);
  });

  it('ignores touches while the right one is being confirmed', () => {
    const { wait, of } = play();
    touch(strings.knees);
    touch(strings.belly);
    touch(strings.knees);
    expect(of('correct')).toHaveLength(1);
    expect(of('wrong')).toHaveLength(0);
    wait();
    expect(of('instruction')).toHaveLength(2);
  });
});
