// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { kitScheduler } from '../../../activityShell/kitTime.ts';
import { FakeAudioContext } from '../../../audio/testing/fakeAudioContext.ts';
import { makeGarden, solveGarden, walkGarden, type Move } from '../../../core/curriculum/garden.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { Lab, type LabProps, type LabTopic } from './Lab.tsx';
import type { MotionInput } from './Motion.tsx';
import { buildTuneChallenge } from './Music.tsx';
import { buildContrastRounds } from './musicContrasts.ts';
import { buildClockGoals, turnClockHand } from './Time.tsx';
import { strings } from './strings.ts';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The first seed whose garden passes. Gardens are made from the seed, so a test picks its own. */
function seedWhere(band: LabProps['band'], passes: (program: Move[], blockedRight: boolean) => boolean): number {
  for (let seed = 0; seed < 10_000; seed += 1) {
    const garden = makeGarden(band, seed);
    if (passes(solveGarden(garden) ?? [], walkGarden(garden, ['right']).length === 1)) return seed;
  }
  throw new Error('No such garden.');
}
const twoRightThenUp = seedWhere('band-3-5', (program) => program.join() === 'right,right,up');

function open(topic: LabTopic, band: LabProps['band'] = 'band-3-5', motionInput?: MotionInput, seed = twoRightThenUp) {
  const speak = vi.fn<(handle: SpokenHandle) => void>();
  const speakLabel = vi.fn<(handle: SpokenHandle) => void>();
  const show = vi.fn<(handle: SpokenHandle) => void>();
  const clock = kitScheduler.pin(0);
  const props = { topic, band, seed, muted: false, speak, speakLabel, show, motionInput };
  const view = render(<Lab {...props} />);
  act(() => clock.advance(0));
  return { ...view, props, speak, speakLabel, show, clock, advance: (ms: number) => act(() => clock.advance(ms)) };
}

const formatClock = (q: number) => `${Math.floor(q / 4) || 12}:${String((q % 4) * 15).padStart(2, '0')}`;

const bee = () => screen.getByRole('img', { name: strings.bee.text }).parentElement;
const time = () => screen.getByRole('status').textContent;
const flushSpeech = () =>
  act(() => {
    kitScheduler.manual?.advance(0);
  });
const button = (name: SpokenHandle) => screen.getByRole('button', { name: name.text });
const click = (name: SpokenHandle) => fireEvent.click(button(name));

const gardenOnScreen = () => screen.getByLabelText(strings.flower.text).closest('.wk-lab-garden')?.innerHTML;
const hourButton = (root: HTMLElement) => {
  const found = root.querySelector('button[data-hand="hour"]');
  if (!(found instanceof HTMLButtonElement)) throw new Error('Missing hour hand button');
  return found;
};
const minuteButton = (root: HTMLElement) => {
  const found = root.querySelector('button[data-hand="minute"]');
  if (!(found instanceof HTMLButtonElement)) throw new Error('Missing minute hand button');
  return found;
};
const clockWrap = (root: HTMLElement) => {
  const found = root.querySelector('.wk-lab-clock-wrap');
  if (!(found instanceof HTMLDivElement)) throw new Error('Missing clock wrap');
  vi.spyOn(found, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
  return found;
};

const pictures = () => [...document.querySelectorAll('.wk-lab-sound-svg')].map((svg) => svg.innerHTML);

describe('field guide labs', () => {
  it('starts after the host clears the previous lesson speech and cancels on rapid exit', () => {
    const clock = kitScheduler.pin(0);
    const speech: SpokenHandle[] = [];
    const speak = (handle: SpokenHandle) => speech.push(handle);
    function Host() {
      useEffect(() => {
        speech.length = 0;
      }, []);
      return (
        <Lab
          band='band-3-5'
          topic='coding'
          seed={twoRightThenUp}
          speak={speak}
          speakLabel={speak}
          show={() => undefined}
          muted={false}
        />
      );
    }
    const view = render(<Host />);
    act(() => clock.advance(0));
    expect(speech).toEqual([strings.coding]);
    view.unmount();
    render(<Host />).unmount();
    act(() => clock.advance(0));
    expect(speech).toEqual([]);
  });

  it('speaks once per instruction, hands it to the host to replay, and respects mute', () => {
    const { props, speak, show, rerender } = open('coding');
    expect(speak).toHaveBeenCalledWith(strings.coding);
    expect(show).toHaveBeenLastCalledWith(strings.coding);
    const replacement = vi.fn<LabProps['speak']>();
    rerender(<Lab {...props} speak={replacement} />);
    flushSpeech();
    expect(replacement).not.toHaveBeenCalled();
    rerender(<Lab {...props} topic='time' muted />);
    flushSpeech();
    const firstGoal = buildClockGoals('band-3-5', props.seed)[0];
    if (!firstGoal) throw new Error('Missing first clock goal');
    expect(show).toHaveBeenLastCalledWith(firstGoal.prompt);
    expect(speak).toHaveBeenCalledTimes(1);
    rerender(<Lab {...props} topic='time' />);
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(firstGoal.prompt);
  });

  it('grows a new garden after the bee reaches the flower', () => {
    const { advance, clock } = open('coding');
    expect(screen.queryByRole('button', { name: strings.newGarden.text })).toBeNull();
    const first = gardenOnScreen();
    for (const move of [strings.right, strings.right, strings.up]) click(move);
    click(strings.run);
    for (let step = 0; step < 3; step += 1) advance(600);
    click(strings.newGarden);
    expect(within(screen.getByRole('group')).queryAllByRole('button')).toHaveLength(0);
    expect(gardenOnScreen()).not.toBe(first);
    expect(clock.pending()).toBeLessThanOrEqual(1);
  });

  it('snaps clicks, keyboard presses and a drag into the same runnable program, then edits it', () => {
    const { advance, speak, unmount, clock } = open('coding');
    const box = screen.getByRole('group', { name: strings.steps.text });
    vi.spyOn(box, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100, 300, 100));
    const right = button(strings.right);
    fireEvent.pointerDown(right, { button: 0, buttons: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(window, { clientX: 10, clientY: 10 });
    fireEvent.keyDown(right, { key: 'Enter' });
    fireEvent.pointerDown(button(strings.up), { button: 0, buttons: 1, clientX: 100, clientY: 10 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 100, clientY: 120 });
    fireEvent.pointerUp(window, { clientX: 100, clientY: 120 });
    expect(within(box).getAllByRole('button')).toHaveLength(3);
    click(strings.run);
    const start = bee();
    advance(600);
    expect(bee()).not.toBe(start);
    advance(600);
    advance(600);
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.reached);
    expect(bee()).toBe(screen.getByLabelText(strings.flower.text).parentElement);
    fireEvent.click(within(box).getByRole('button', { name: `${strings.remove.text} 3 ${strings.up.text}` }));
    expect(bee()).toBe(start);
    click(strings.run);
    advance(600);
    advance(600);
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.short);
    click(strings.run);
    unmount();
    expect(clock.pending()).toBe(0);
  });

  it.each([
    ['a border', 'band-3-5', [strings.up, strings.up, strings.up], 0],
    ['a border', 'band-6-8', [strings.left], 0],
    ['a rock', 'band-9-12', [strings.right], seedWhere('band-9-12', (_program, blockedRight) => blockedRight)],
  ] as const)('stops before %s in %s', (_what, band, moves, seed) => {
    const { advance, speak } = open('coding', band, undefined, seed);
    for (const move of moves) click(move);
    click(strings.run);
    moves.forEach(() => advance(600));
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.blocked);
    click(strings.clear);
    expect(within(screen.getByRole('group')).queryAllByRole('button')).toHaveLength(0);
  });

  it('keeps the gesture after a miss, accepts the same match from an adapter and unsubscribes', () => {
    const listeners = new Set<Parameters<MotionInput['subscribe']>[0]>();
    const input: MotionInput = {
      subscribe(match) {
        listeners.add(match);
        return () => listeners.delete(match);
      },
    };
    const { speak, unmount } = open('motion', 'band-3-5', input);
    click(strings.pointUp);
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.watch);
    click(strings.clap);
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.copyUp);
    act(() => listeners.forEach((match) => match('pointUp')));
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.matched);
    click(strings.newPattern);
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.copyUp);
    unmount();
    expect(listeners.size).toBe(0);
  });

  it('schedules beats around rests, keeps edits by instrument, and cuts off sound on mute and exit', () => {
    const audio = new FakeAudioContext();
    vi.stubGlobal('AudioContext', function () {
      return audio.asAudioContext();
    });
    const { props, rerender, advance, unmount, clock } = open('music');
    click(strings.play);
    const sounds = () => audio.oscillators.map((osc) => osc.frequency.events[0]);
    expect(sounds()).toEqual([
      ['set', 175, 0],
      ['set', 175, 1.36],
      ['set', 890, 2.04],
    ]);
    advance(680);
    expect(screen.getByRole('button', { current: 'step' }).ariaLabel).toContain(strings.rest.text);
    click(strings.stop);
    expect(clock.pending()).toBe(0);
    expect(audio.gains[0]?.output).toBeUndefined();
    click(strings.melody);
    const beat = `${strings.beat.text} 1 ${strings.note.text}`;
    fireEvent.click(screen.getByRole('button', { name: `${beat} 1` }));
    click(strings.rhythm);
    click(strings.melody);
    click(strings.play);
    expect(sounds().slice(-4)).toEqual([
      ['set', 392, 0],
      ['set', 392, 0.68],
      ['set', 523.25, 1.36],
      ['set', 261.63, 2.04],
    ]);
    const bus = audio.oscillators.at(-1)?.output?.output;
    expect(bus?.output).toBe(audio.destination);
    rerender(<Lab {...props} muted />);
    expect(bus?.output).toBeUndefined();
    advance(2720);
    const before = sounds();
    click(strings.play);
    expect(sounds()).toEqual(before);
    unmount();
    expect(audio.closed).toBe(true);
    expect(clock.pending()).toBe(0);
  });

  it('still plays the visual rhythm if the device cannot create an audio context', () => {
    vi.stubGlobal('AudioContext', function () {
      throw new Error('No device');
    });
    const { advance } = open('music', 'band-9-12');
    click(strings.play);
    advance(480 * 7);
    expect(screen.getByRole('button', { current: 'step' }).ariaLabel).toContain(strings.rest.text);
    advance(480);
    expect(screen.queryByRole('button', { current: 'step' })).toBeNull();
  });

  it('cannot skip to a new clock challenge after the parent limit', () => {
    const { props, rerender } = open('time');
    const before = time();
    rerender(<Lab {...props} checkpoint={() => true} />);
    click(strings.nextTime);
    expect(time()).toBe(before);
  });

  it('keeps coding prompts aligned with the Run button label', () => {
    expect(strings.coding.text.toLowerCase()).toContain('press run');
    expect(strings.coding.text.toLowerCase()).not.toContain('press play');
    expect(strings.codingRocks.text.toLowerCase()).toContain('press run');
    expect(strings.codingRocks.text.toLowerCase()).not.toContain('press play');
    expect(strings.full.text.toLowerCase()).toContain('press run');
  });

  it('builds varied seeded clock goals whose named hand never starts on its target', () => {
    const wordToHour = new Map<string, number>([
      ['one', 1],
      ['two', 2],
      ['three', 3],
      ['four', 4],
      ['five', 5],
      ['six', 6],
      ['seven', 7],
      ['eight', 8],
      ['nine', 9],
      ['ten', 10],
      ['eleven', 11],
      ['twelve', 12],
    ]);
    for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
      const orders = new Set<string>();
      const violations: string[] = [];
      for (let seed = 0; seed < 200; seed += 1) {
        const goals = buildClockGoals(band, seed);
        orders.add(goals.map((goal) => `${goal.start}->${goal.target}`).join(','));
        for (const { start, target, prompt } of goals) {
          if (start === target) violations.push(`${band} seed=${seed} start===target (${start})`);
          const longMatch = /long hand (?:goes )?to ([a-z]+)/i.exec(prompt.text);
          if (longMatch?.[1]) {
            const targetMinuteTick = (wordToHour.get(longMatch[1].toLowerCase()) ?? 12) % 12;
            if (((start % 4) * 3) % 12 === targetMinuteTick) {
              violations.push(`${band} seed=${seed} ${prompt.text} start=${start}`);
            }
          }
          const shortMatch = /short hand to ([a-z]+)/i.exec(prompt.text);
          if (shortMatch?.[1]) {
            const targetHour = wordToHour.get(shortMatch[1].toLowerCase()) ?? 12;
            const startHour = Math.floor(start / 4) || 12;
            if (startHour === targetHour) {
              violations.push(`${band} seed=${seed} ${prompt.text} start=${start}`);
            }
          }
        }
      }
      expect(violations).toEqual([]);
      expect(orders.size).toBeGreaterThan(20);
    }
  });

  it('moves by whole hours only for ages 3 to 5', () => {
    const goals = buildClockGoals('band-3-5', twoRightThenUp);
    const first = goals[0];
    const second = goals[1];
    if (!first || !second) throw new Error('Missing 3-5 clock goals');
    const { speak } = open('time', 'band-3-5');
    expect(screen.queryByRole('button', { name: strings.half.text })).toBeNull();
    expect(screen.queryByRole('button', { name: strings.quarter.text })).toBeNull();
    expect(screen.queryByRole('button', { name: strings.back.text })).toBeNull();
    const steps = ((first.target - first.start + 48) % 48) / 4;
    for (let i = 0; i < steps; i += 1) click(strings.hour);
    expect(time()).toBe(formatClock(first.target));
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.clockMatch);
    click(strings.nextTime);
    expect(time()).toBe(formatClock(second.start));
    click(strings.hour);
    click(strings.reset);
    expect(time()).toBe(formatClock(second.start));
  });

  it('moves by hours and half hours for ages 6 to 8 and sets both hands between hour marks', () => {
    const goals = buildClockGoals('band-6-8', twoRightThenUp);
    const first = goals[0];
    if (!first) throw new Error('Missing 6-8 clock goals');
    const { speak } = open('time', 'band-6-8');
    expect(screen.queryByRole('button', { name: strings.quarter.text })).toBeNull();
    expect(screen.queryByRole('button', { name: strings.back.text })).toBeNull();
    const halfSteps = ((first.target - first.start + 48) % 48) / 2;
    for (let i = 0; i < halfSteps; i += 1) click(strings.half);
    expect(time()).toBe(formatClock(first.target));
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.clockMatch);
    const face = screen.getByRole('img');
    expect(face.querySelector(`path[transform="rotate(${first.target * 7.5})"]`)).not.toBeNull();
    click(strings.reset);
    expect(time()).toBe(formatClock(first.start));
  });

  it('crosses twelve both ways, including a quarter to and a quarter past', () => {
    const goals = buildClockGoals('band-9-12', 0);
    const { speak } = open('time', 'band-9-12', undefined, 0);
    for (const goal of goals) {
      expect(time()).toBe(formatClock(goal.start));
      const diff = (goal.target - goal.start + 48) % 48;
      for (let i = 0; i < diff; i += 1) click(strings.quarter);
      expect(time()).toBe(formatClock(goal.target));
      flushSpeech();
      expect(speak).toHaveBeenLastCalledWith(strings.clockMatch);
      click(strings.nextTime);
    }
    // Starting the next shuffled cycle avoids repeating the last target back to back.
    const nextGoals = buildClockGoals('band-9-12', 1);
    const expectedNext = nextGoals[0]?.target === goals.at(-1)?.target ? nextGoals[1] : nextGoals[0];
    click(strings.back);
    click(strings.quarter);
    expect(time()).toBe(formatClock(expectedNext?.start ?? 0));
  });

  it('speaks Time controls on focus and deduplicates pointermove followed by focus', () => {
    const { speakLabel: speak } = open('time', 'band-9-12');
    speak.mockClear();
    const half = button(strings.half);
    fireEvent.pointerMove(half, { pointerType: 'mouse' });
    fireEvent.focus(half);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith(strings.half);

    fireEvent.focus(button(strings.quarter));
    expect(speak).toHaveBeenLastCalledWith(strings.quarter);
    fireEvent.focus(button(strings.hour));
    expect(speak).toHaveBeenLastCalledWith(strings.hour);
    fireEvent.focus(button(strings.back));
    expect(speak).toHaveBeenLastCalledWith(strings.back);
    fireEvent.focus(button(strings.nextTime));
    expect(speak).toHaveBeenLastCalledWith(strings.nextTime);
    click(strings.half);
    fireEvent.focus(button(strings.reset));
    expect(speak).toHaveBeenLastCalledWith(strings.reset);
  });

  it('names a tapped control for a finger, and does not repeat the name for a mouse click', () => {
    const { speakLabel } = open('time', 'band-9-12');
    speakLabel.mockClear();
    const half = button(strings.half);
    fireEvent.pointerMove(half, { pointerType: 'touch' });
    expect(speakLabel).not.toHaveBeenCalled();
    fireEvent.click(half);
    expect(speakLabel.mock.calls).toEqual([[strings.half]]);

    const quarter = button(strings.quarter);
    fireEvent.pointerMove(quarter, { pointerType: 'mouse' });
    fireEvent.click(quarter);
    expect(speakLabel.mock.calls).toEqual([[strings.half], [strings.quarter]]);
  });

  it('speaks Coding controls on focus/hover and keeps keyboard carry blur working', () => {
    const { speakLabel: speak } = open('coding', 'band-6-8');
    speak.mockClear();
    const right = button(strings.right);
    fireEvent.pointerMove(right, { pointerType: 'mouse' });
    fireEvent.focus(right);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenLastCalledWith(strings.right);

    fireEvent.focus(button(strings.left));
    expect(speak).toHaveBeenLastCalledWith(strings.left);
    fireEvent.focus(button(strings.up));
    expect(speak).toHaveBeenLastCalledWith(strings.up);
    fireEvent.focus(button(strings.down));
    expect(speak).toHaveBeenLastCalledWith(strings.down);

    click(strings.right);
    fireEvent.focus(button(strings.run));
    expect(speak).toHaveBeenLastCalledWith(strings.run);
    fireEvent.focus(button(strings.clear));
    expect(speak).toHaveBeenLastCalledWith(strings.clear);
    fireEvent.focus(screen.getByRole('button', { name: `${strings.remove.text} 1 ${strings.right.text}` }));
    expect(speak).toHaveBeenLastCalledWith(strings.remove);
  });

  it('speaks Motion and Music controls on focus/hover and stays silent when muted', () => {
    const motion = open('motion', 'band-9-12');
    motion.speakLabel.mockClear();
    const clap = button(strings.clap);
    fireEvent.pointerMove(clap, { pointerType: 'mouse' });
    fireEvent.focus(clap);
    expect(motion.speakLabel).toHaveBeenCalledTimes(1);
    expect(motion.speakLabel).toHaveBeenLastCalledWith(strings.clap);
    fireEvent.focus(button(strings.pointLeft));
    expect(motion.speakLabel).toHaveBeenLastCalledWith(strings.pointLeft);
    fireEvent.focus(button(strings.pointRight));
    expect(motion.speakLabel).toHaveBeenLastCalledWith(strings.pointRight);
    fireEvent.focus(button(strings.pointUp));
    expect(motion.speakLabel).toHaveBeenLastCalledWith(strings.pointUp);
    motion.unmount();

    const music = open('music', 'band-3-5');
    music.speakLabel.mockClear();
    const rhythm = button(strings.rhythm);
    fireEvent.pointerMove(rhythm, { pointerType: 'mouse' });
    fireEvent.focus(rhythm);
    expect(music.speakLabel).toHaveBeenCalledTimes(1);
    expect(music.speakLabel).toHaveBeenLastCalledWith(strings.rhythm);
    fireEvent.focus(button(strings.melody));
    expect(music.speakLabel).toHaveBeenLastCalledWith(strings.melody);
    fireEvent.focus(button(strings.play));
    expect(music.speakLabel).toHaveBeenLastCalledWith(strings.play);
    fireEvent.focus(screen.getByRole('button', { name: `${strings.beat.text} 1 ${strings.drum.text}` }));
    expect(music.speakLabel).toHaveBeenLastCalledWith(strings.drum);
    fireEvent.focus(screen.getByRole('button', { name: `${strings.beat.text} 2 ${strings.rest.text}` }));
    expect(music.speakLabel).toHaveBeenLastCalledWith(strings.rest);

    music.rerender(<Lab {...music.props} muted />);
    music.speakLabel.mockClear();
    fireEvent.focus(button(strings.melody));
    expect(music.speakLabel).not.toHaveBeenCalled();
  });

  it('builds valid Copy my tune challenges and lets the child match Fern or return to free play', () => {
    for (const band of ['band-3-5', 'band-6-8', 'band-9-12'] as const) {
      const expectedLength = band === 'band-3-5' ? 3 : 4;
      const maxNote = band === 'band-3-5' ? 3 : band === 'band-6-8' ? 4 : 5;
      for (let seed = 0; seed < 50; seed += 1) {
        const rhythm = buildTuneChallenge(band, 'rhythm', seed);
        expect(rhythm).toHaveLength(expectedLength);
        expect(rhythm.filter((v) => v > 0).length).toBeGreaterThanOrEqual(2);
        for (const v of rhythm) expect(v).toBeGreaterThanOrEqual(0);
        for (const v of rhythm) expect(v).toBeLessThanOrEqual(2);

        const melody = buildTuneChallenge(band, 'melody', seed);
        expect(melody).toHaveLength(expectedLength);
        expect(new Set(melody).size).toBeGreaterThanOrEqual(2);
        for (const v of melody) expect(v).toBeGreaterThanOrEqual(1);
        for (const v of melody) expect(v).toBeLessThanOrEqual(maxNote);
      }
    }

    const { advance, speak } = open('music', 'band-3-5', undefined, 7);
    const target = buildTuneChallenge('band-3-5', 'rhythm', 7);
    click(strings.copyTune);
    // Target plays automatically across its beats.
    advance(680 * target.length);
    const beats = screen.getAllByRole('button', { name: new RegExp(`^${strings.beat.text} `) });
    expect(beats).toHaveLength(target.length);

    // Pressing Play before matching highlights differing boxes calmly.
    click(strings.play);
    advance(680 * target.length);
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.tuneTryAgain);
    expect(document.querySelectorAll('[data-miss="true"]').length).toBeGreaterThan(0);

    // Cycle each box from 0 to its target value to match the tune.
    target.forEach((value, index) => {
      const box = screen.getAllByRole('button', { name: new RegExp(`^${strings.beat.text} ${index + 1} `) })[0];
      if (!box) throw new Error(`Missing beat ${index + 1}`);
      for (let clicks = 0; clicks < value; clicks += 1) fireEvent.click(box);
    });
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.tuneMatched);

    // Return to free play keeps all 4 default beats.
    click(strings.freePlay);
    expect(screen.getAllByRole('button', { name: new RegExp(`^${strings.beat.text} `) })).toHaveLength(4);
  });

  it('turns clock hands directly by drag or tap, with geared hour rollover', () => {
    // Whole-hour steps (band-3-5)
    expect(turnClockHand(0, 'hour', 90, null, 4)).toBe(12); // 3:00
    expect(turnClockHand(12, 'hour', 180, null, 4)).toBe(24); // 6:00
    expect(turnClockHand(24, 'hour', 0, null, 4)).toBe(0); // 12:00

    // Half-hour steps (band-6-8) geared crossing 3 and 9
    expect(turnClockHand(0, 'minute', 100, 80, 2)).toBe(2); // 12:00 -> 12:30
    expect(turnClockHand(2, 'minute', 80, 100, 2)).toBe(0); // 12:30 -> 12:00
    expect(turnClockHand(2, 'minute', 280, 260, 2)).toBe(4); // 12:30 -> 1:00
    expect(turnClockHand(4, 'minute', 260, 280, 2)).toBe(2); // 1:00 -> 12:30

    // Quarter-hour steps (band-9-12) geared across 12 (boundary between :45 and :00 is at 315 deg)
    expect(turnClockHand(47, 'minute', 320, 310, 1)).toBe(0); // 11:45 -> 12:00
    expect(turnClockHand(0, 'minute', 310, 320, 1)).toBe(47); // 12:00 -> 11:45
    expect(turnClockHand(16, 'hour', 120, null, 1)).toBe(16); // 4:00 at 120 deg
    expect(turnClockHand(18, 'hour', 127.5, null, 1)).toBe(18); // preserves :30

    // UI tests via useCarry: drag, click-then-click, arrow keys, Escape put-back, pointercancel put-back.
    // 1. Drag short hand to 3:00 on band-3-5.
    const young = open('time', 'band-3-5', undefined, 0);
    clockWrap(young.container);
    const youngHour = hourButton(young.container);
    fireEvent.focus(youngHour);
    expect(young.speakLabel).toHaveBeenLastCalledWith(strings.shortHand);
    fireEvent.pointerDown(youngHour, { button: 0, buttons: 1, clientX: 100, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 180, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(window, { button: 0, clientX: 180, clientY: 100, pointerId: 1 });
    expect(time()).toBe('3:00');
    young.unmount();

    // 2. Click-to-pick-up then click-to-place long hand to :30 on band-6-8.
    const mid = open('time', 'band-6-8', undefined, 0);
    clockWrap(mid.container);
    const midMinute = minuteButton(mid.container);
    fireEvent.focus(midMinute);
    expect(mid.speakLabel).toHaveBeenLastCalledWith(strings.longHand);
    fireEvent.pointerDown(midMinute, { button: 0, buttons: 1, clientX: 100, clientY: 40, pointerId: 1 });
    fireEvent.pointerUp(window, { button: 0, clientX: 100, clientY: 40, pointerId: 1 });
    expect(midMinute.getAttribute('aria-pressed')).toBe('true');
    fireEvent.pointerMove(window, { buttons: 0, clientX: 100, clientY: 180, pointerId: 1 });
    fireEvent.pointerUp(window, { button: 0, clientX: 100, clientY: 180, pointerId: 1 });
    expect(midMinute.getAttribute('aria-pressed')).toBe('false');
    expect(time().endsWith(':30')).toBe(true);

    // 3. Arrow keys turn directly when focused, and also when picked up with Enter.
    const beforeArrow = time();
    fireEvent.keyDown(midMinute, { key: 'ArrowRight' });
    expect(time()).not.toBe(beforeArrow);

    // 4. Escape puts the hand back to where it was when picked up with Enter.
    const beforePick = time();
    fireEvent.keyDown(midMinute, { key: 'Enter' });
    expect(midMinute.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(midMinute, { key: 'ArrowRight' });
    expect(time()).not.toBe(beforePick);
    fireEvent.keyDown(midMinute, { key: 'Escape' });
    expect(midMinute.getAttribute('aria-pressed')).toBe('false');
    expect(time()).toBe(beforePick);

    // 5. Cancelled pointer puts the hand back during a drag.
    const beforeCancel = time();
    const midHour = hourButton(mid.container);
    fireEvent.pointerDown(midHour, { button: 0, buttons: 1, clientX: 100, clientY: 50, pointerId: 2 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 20, clientY: 100, pointerId: 2 });
    expect(time()).not.toBe(beforeCancel);
    fireEvent.pointerCancel(window, { pointerId: 2 });
    expect(time()).toBe(beforeCancel);
    mid.unmount();
  });

  it('plays pitched melody notes on first play and replay when switching modes in Copy my tune', () => {
    const audio = new FakeAudioContext();
    vi.stubGlobal('AudioContext', function () {
      return audio.asAudioContext();
    });
    const { advance } = open('music', 'band-9-12', undefined, 0);
    const pitches = [261.63, 293.66, 329.63, 392, 440];
    const target = buildTuneChallenge('band-9-12', 'melody', 1);
    const expectedFreqs = target.map((value) => pitches[value - 1]);

    click(strings.copyTune);
    advance(480 * 4);
    audio.oscillators.length = 0;

    // Switching from Rhythm Copy my tune to Melody Copy my tune must play Melody pitches immediately.
    click(strings.melody);
    const firstPlayFreqs = audio.oscillators.map((osc) => osc.frequency.events[0]?.[1]);
    expect(firstPlayFreqs).toEqual(expectedFreqs);

    advance(480 * target.length);
    audio.oscillators.length = 0;

    click(strings.hearTune);
    const replayFreqs = audio.oscillators.map((osc) => osc.frequency.events[0]?.[1]);
    expect(replayFreqs).toEqual(firstPlayFreqs);
  });

  it('offers distinct hand selectors so both hands stay selectable when coinciding at 12:00', () => {
    for (const band of ['band-6-8', 'band-9-12'] as const) {
      const view = open('time', band, undefined, 0);
      const selectShort = screen.getByRole('button', { name: strings.shortHand.text });
      const selectLong = screen.getByRole('button', { name: strings.longHand.text });
      const hour = hourButton(view.container);
      const minute = minuteButton(view.container);

      fireEvent.click(selectShort);
      expect(selectShort.getAttribute('aria-pressed')).toBe('true');
      expect(selectLong.getAttribute('aria-pressed')).toBe('false');
      expect(hour.dataset.activeHand).toBe('true');
      expect(minute.dataset.activeHand).toBe('false');

      fireEvent.click(selectLong);
      expect(selectShort.getAttribute('aria-pressed')).toBe('false');
      expect(selectLong.getAttribute('aria-pressed')).toBe('true');
      expect(hour.dataset.activeHand).toBe('false');
      expect(minute.dataset.activeHand).toBe('true');

      // Moving via keyboard still works on both hands regardless of which is selected.
      const before = time();
      fireEvent.keyDown(hour, { key: 'ArrowRight' });
      expect(time()).not.toBe(before);
      const afterHour = time();
      fireEvent.keyDown(minute, { key: 'ArrowRight' });
      expect(time()).not.toBe(afterHour);
      view.unmount();
    }
  });

  it('runs Listen and compare rounds with synced header prompt, stable pressed tabs, and playable sound cards', () => {
    const audio = new FakeAudioContext();
    vi.stubGlobal('AudioContext', function () {
      return audio.asAudioContext();
    });
    const { speak, show } = open('music', 'band-6-8', undefined, 12);
    expect(button(strings.freePlay).getAttribute('aria-pressed')).toBe('true');
    expect(button(strings.copyTune).getAttribute('aria-pressed')).toBe('false');
    expect(button(strings.listenCompare).getAttribute('aria-pressed')).toBe('false');

    click(strings.copyTune);
    expect(button(strings.copyTune).getAttribute('aria-pressed')).toBe('true');
    expect(button(strings.freePlay).getAttribute('aria-pressed')).toBe('false');
    expect(show).toHaveBeenLastCalledWith(strings.copyTunePrompt);

    click(strings.listenCompare);
    expect(button(strings.listenCompare).getAttribute('aria-pressed')).toBe('true');
    expect(button(strings.freePlay).getAttribute('aria-pressed')).toBe('false');
    expect(button(strings.copyTune).getAttribute('aria-pressed')).toBe('false');

    const roundBox = document.querySelector('.wk-lab-contrast');
    expect(roundBox).not.toBeNull();
    expect(audio.oscillators.length).toBeGreaterThan(0);

    const firstRound = buildContrastRounds('band-6-8', 12)[0];
    if (!firstRound) throw new Error('Missing contrast round');
    expect(show).toHaveBeenLastCalledWith(firstRound.prompt);

    const soundCards = document.querySelectorAll('.wk-lab-sound-card');
    expect(soundCards.length).toBe(firstRound.sound.kind === 'instrument' ? 1 : 2);
    audio.oscillators.length = 0;
    const firstCard = soundCards[0];
    if (firstCard instanceof HTMLButtonElement) fireEvent.click(firstCard);
    expect(audio.oscillators.length).toBeGreaterThan(0);

    const wrongOption = firstRound.options.find((opt) => opt.id !== firstRound.answer);
    const answerOption = firstRound.options.find((opt) => opt.id === firstRound.answer);
    if (!wrongOption || !answerOption) throw new Error('Missing options');

    const wrongBtn = screen.getByRole('button', { name: wrongOption.label.text });
    const answerBtn = screen.getByRole('button', { name: answerOption.label.text });
    fireEvent.click(wrongBtn);
    expect(wrongBtn.dataset.tried).toBe('true');
    fireEvent.click(wrongBtn);
    expect(answerBtn.dataset.hint).toBe('true');
    fireEvent.click(answerBtn);
    expect(screen.getByRole('button', { name: strings.nextSound.text })).toBeTruthy();
    expect(speak).toHaveBeenCalledWith(firstRound.because);
    expect(show).toHaveBeenLastCalledWith(firstRound.because);
    click(strings.nextSound);
    expect(screen.queryByRole('button', { name: strings.nextSound.text })).toBeNull();
  });

  it('shows what the two sounds are like only once the round is answered, or when there is no sound', () => {
    const { props, rerender } = open('music', 'band-6-8', undefined, 12);
    click(strings.listenCompare);
    const [first, second] = pictures();
    expect(first).toBe(second);

    const round = buildContrastRounds('band-6-8', 12)[0];
    const answer = round?.options.find((option) => option.id === round.answer);
    if (answer === undefined) throw new Error('Missing answer');
    fireEvent.click(screen.getByRole('button', { name: answer.label.text }));
    expect(new Set(pictures()).size).toBe(2);

    click(strings.nextSound);
    expect(new Set(pictures()).size).toBe(1);
    rerender(<Lab {...props} muted />);
    expect(new Set(pictures()).size).toBe(2);
  });

  it('plays a new sound only after its instruction, and not at all if the child has moved on', async () => {
    const audio = new FakeAudioContext();
    vi.stubGlobal('AudioContext', function () {
      return audio.asAudioContext();
    });
    let speech = Promise.withResolvers<void>();
    const speechSettled = () => {
      speech = Promise.withResolvers<void>();
      return speech.promise;
    };
    const voiceEnds = () =>
      act(async () => {
        speech.resolve();
        await speech.promise;
      });
    const { props, rerender, advance } = open('music', 'band-6-8', undefined, 12);
    rerender(<Lab {...props} speechSettled={speechSettled} />);

    click(strings.copyTune);
    advance(1000);
    expect(audio.oscillators).toHaveLength(0);
    await voiceEnds();
    expect(audio.oscillators.length).toBeGreaterThan(0);

    audio.oscillators.length = 0;
    click(strings.listenCompare);
    advance(1000);
    click(strings.freePlay);
    await voiceEnds();
    expect(audio.oscillators).toHaveLength(0);

    // Turning the voice off ends the instruction. The sound that waited for it stays silent too.
    click(strings.listenCompare);
    advance(1000);
    rerender(<Lab {...props} speechSettled={speechSettled} muted />);
    await voiceEnds();
    expect(audio.oscillators).toHaveLength(0);
  });
});
