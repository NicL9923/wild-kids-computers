// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clickCarry, spreadTargets } from '../../activityShell/testing/carry.ts';
import type { LessonStep } from '../../core/curriculum/catalog/buildTopic.ts';
import { modules } from '../../core/curriculum/catalog/index.ts';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import { StepPlayer } from './StepPlayer.tsx';
import { strings } from './strings.ts';
import { useSpeakControl } from './useSpeakControl.ts';

afterEach(cleanup);

type PlayedStep = Exclude<LessonStep, { kind: 'try' }>;
type StepOf<K extends PlayedStep['kind']> = Extract<PlayedStep, { kind: K }>;

const steps = modules.flatMap((topic) =>
  topic.lessons.flatMap((lesson) =>
    (lesson.steps ?? []).flatMap((step, stepIndex) =>
      step.kind === 'try' ? [] : [{ lessonId: lesson.id, band: lesson.band, step, stepIndex }],
    ),
  ),
);
type Entry = (typeof steps)[number];

function isKind<K extends PlayedStep['kind']>(entry: Entry, kind: K): entry is Entry & { readonly step: StepOf<K> } {
  return entry.step.kind === kind;
}

function open(entry: Entry, misses = 0, lastWrongReason: SpokenHandle | null = null) {
  const spies = {
    onWrong: vi.fn<(reason?: SpokenHandle, because?: SpokenHandle) => void>(),
    onAdvance: vi.fn<(because?: SpokenHandle) => void>(),
    speak: vi.fn<(handle: SpokenHandle) => void>(),
    speakSequence: vi.fn<(handles: readonly SpokenHandle[]) => void>(),
  };
  function Harness() {
    const sayControl = useSpeakControl(() => undefined, false);
    return (
      <StepPlayer
        {...spies}
        lessonId={entry.lessonId}
        stepIndex={entry.stepIndex}
        step={entry.step}
        band={entry.band}
        seed={7}
        misses={misses}
        lastWrongReason={lastWrongReason}
        speakLabel={() => undefined}
        play={() => undefined}
        sayControl={sayControl}
      />
    );
  }
  const { container, unmount } = render(<Harness />);
  spreadTargets(container, '[data-target-id], [data-slot-index]');
  const press = (label: SpokenHandle) => {
    // A picture that is itself a number comes before the words.
    const button = [...container.querySelectorAll('button')].find((each) => each.textContent?.endsWith(label.text));
    if (button === undefined) throw new Error(`No button says "${label.text}"`);
    fireEvent.click(button);
  };
  const carry = (item: string, target: string) => clickCarry(container, `[data-item-id="${item}"]`, target);
  return { ...spies, container, unmount, press, carry };
}

type Screen = ReturnType<typeof open>;
const target = (id: string) => `[data-target-id="${id}"]`;
const slot = (index: number) => `[data-slot-index="${String(index)}"]`;

/** Seats each item in the first place that fits it and still has room, trying others when stuck. */
function seats(step: StepOf<'place'>): ReadonlyMap<string, string> {
  const room = new Map(step.targets.map(({ id, capacity }) => [id, capacity]));
  const seated = new Map<string, string>();
  const seatFrom = (index: number): boolean => {
    const item = step.items[index];
    if (item === undefined) return true;
    for (const id of item.fits) {
      const left = room.get(id) ?? 0;
      if (left === 0) continue;
      room.set(id, left - 1);
      seated.set(item.id, id);
      if (seatFrom(index + 1)) return true;
      room.set(id, left);
    }
    return false;
  };
  if (!seatFrom(0)) throw new Error('No way to seat every item');
  return seated;
}

/** Does what the step asks, the way a child who knows the answer would. */
function solve(step: PlayedStep, { press, carry }: Screen): void {
  switch (step.kind) {
    case 'say':
    case 'show':
      press(strings.next);
      return;
    case 'predict': {
      const guess = step.choices[0];
      if (guess === undefined) throw new Error('No guess to make');
      press(guess.label);
      press(strings.next);
      return;
    }
    case 'choose': {
      const answer = step.choices[step.answer];
      if (answer === undefined) throw new Error('No right answer');
      press(answer.label);
      return;
    }
    case 'sort':
      for (const item of step.items) carry(item.id, target(item.group));
      return;
    case 'order':
      step.items.forEach((item, index) => carry(item.id, slot(index)));
      return;
    case 'place':
      for (const [item, place] of seats(step)) carry(item, target(place));
      return;
    case 'match':
      for (const pair of step.pairs) carry(pair.id, target(pair.id));
      return;
  }
}

function first<K extends PlayedStep['kind']>(kind: K, ok: (step: StepOf<K>) => boolean = () => true) {
  for (const entry of steps) if (isKind(entry, kind) && ok(entry.step)) return entry;
  throw new Error(`No lesson has a "${kind}" step like that`);
}

describe('StepPlayer', () => {
  it.each(['say', 'show', 'predict', 'choose', 'sort', 'order', 'place', 'match'] as const)(
    'lets a child finish every "%s" step in every lesson without a miss',
    (kind) => {
      const entries = steps.filter((entry) => entry.step.kind === kind);
      expect(entries.length).toBeGreaterThan(0);
      for (const entry of entries) {
        const name = `${entry.lessonId} step ${String(entry.stepIndex)}`;
        const view = open(entry);
        solve(entry.step, view);
        expect(view.onWrong, name).not.toHaveBeenCalled();
        expect(view.onAdvance, name).toHaveBeenCalledTimes(1);
        // A step with a right answer says why it is right, and the others just move on.
        const because = 'because' in entry.step ? [entry.step.because] : [];
        expect(view.onAdvance, name).toHaveBeenCalledWith(...because);
        view.unmount();
      }
    },
  );

  it('takes any guess on a predict step and then tells the child what happens', () => {
    const entry = first('predict');
    for (const guess of entry.step.choices) {
      const view = open(entry);
      view.press(guess.label);
      expect(view.speakSequence).toHaveBeenCalledWith([strings.predicted, entry.step.reveal]);
      expect(view.container.textContent).toContain(entry.step.reveal.text);
      expect(view.onAdvance).not.toHaveBeenCalled();
      view.unmount();
    }
  });

  it('says what a picture is when a child presses it', () => {
    const entry = first('show');
    const view = open(entry);
    for (const card of view.container.querySelectorAll('.fg-visual-card')) fireEvent.click(card);
    expect(view.speak.mock.calls.map(([handle]) => handle)).toEqual(entry.step.visuals.map(({ label }) => label));
  });

  it('gives the reason for each wrong choice and marks it tried', () => {
    const entry = first('choose', (step) => step.choices.some(({ whyWrong }) => whyWrong !== undefined));
    const view = open(entry);
    const wrong = entry.step.choices.filter((_, index) => index !== entry.step.answer);
    for (const choice of wrong) {
      view.press(choice.label);
      expect(view.onWrong).toHaveBeenLastCalledWith(choice.whyWrong, entry.step.because);
    }
    expect(view.container.querySelectorAll('[data-tried="true"]')).toHaveLength(wrong.length);
    expect(view.onAdvance).not.toHaveBeenCalled();
  });

  it('gives the reason for a wrong group, place, or match and leaves the item in the tray', () => {
    const sort = first('sort');
    const [item] = sort.step.items;
    const otherGroup = sort.step.groups.find(({ id }) => id !== item?.group);
    const place = first('place', (step) => step.items.some(({ fits }) => fits.length < step.targets.length));
    const misfit = place.step.items.find(({ fits }) => fits.length < place.step.targets.length);
    const noFit = place.step.targets.find(({ id }) => misfit !== undefined && !misfit.fits.includes(id));
    const match = first('match');
    const [pair, otherPair] = match.step.pairs;
    for (const [entry, moved, to] of [
      [sort, item, otherGroup],
      [place, misfit, noFit],
      [match, pair, otherPair],
    ] as const) {
      if (moved === undefined || to === undefined) throw new Error(`${entry.lessonId} has no wrong move`);
      const view = open(entry);
      view.carry(moved.id, target(to.id));
      expect(view.onWrong).toHaveBeenCalledExactlyOnceWith(moved.whyWrong, entry.step.because);
      expect(view.container.querySelector(`.fg-doit-tray [data-item-id="${moved.id}"]`)).not.toBeNull();
      view.unmount();
    }
  });

  it('marks the steps in the wrong order, and putting them back lets the child start again', () => {
    const entry = first('order');
    const { items } = entry.step;
    const view = open(entry);
    items.toReversed().forEach((item, index) => view.carry(item.id, slot(index)));
    expect(view.onWrong).toHaveBeenCalledExactlyOnceWith(undefined, entry.step.because);
    expect(view.container.querySelectorAll('[data-wrong-slot="true"]').length).toBeGreaterThan(0);

    view.press(strings.putBack);
    expect(view.container.querySelectorAll('.fg-doit-tray [data-item-id]')).toHaveLength(items.length);
    expect(view.container.querySelector('[data-wrong-slot="true"]')).toBeNull();
    solve(entry.step, view);
    expect(view.onAdvance).toHaveBeenCalledTimes(1);
  });

  it.each(['choose', 'sort', 'order', 'place', 'match'] as const)(
    'explains after one miss on a "%s" step and points at the answer after two',
    (kind) => {
      const entry = first(kind);
      const clue = (misses: number, reason: SpokenHandle | null = null) => {
        const { container, unmount } = open(entry, misses, reason);
        const seen = {
          text: container.querySelector('.fg-clue')?.textContent,
          hints: container.querySelectorAll('[data-hint="true"]').length,
        };
        unmount();
        return seen;
      };
      const retry = strings.retry.text;
      expect(clue(0)).toEqual({ text: '', hints: 0 });
      expect(clue(1)).toEqual({ text: `${retry} ${entry.step.prompt.text}`, hints: 0 });
      expect(clue(1, strings.next).text).toBe(`${retry} ${strings.next.text}`);
      // A carried item has two things to point at, the item and where it goes.
      expect(clue(2)).toEqual({ text: `${retry} ${entry.step.because.text}`, hints: kind === 'choose' ? 1 : 2 });
    },
  );
});
