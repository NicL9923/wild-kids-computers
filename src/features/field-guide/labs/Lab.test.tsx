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

const bee = () => screen.getByRole('img', { name: strings.bee.text }).parentElement;
const time = () => screen.getByRole('status').textContent;
const flushSpeech = () =>
  act(() => {
    kitScheduler.manual?.advance(0);
  });
const button = (name: SpokenHandle) => screen.getByRole('button', { name: name.text });
const click = (name: SpokenHandle) => fireEvent.click(button(name));

const gardenOnScreen = () => screen.getByLabelText(strings.flower.text).closest('.wk-lab-garden')?.innerHTML;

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
    expect(show).toHaveBeenLastCalledWith(strings.one);
    expect(speak).toHaveBeenCalledTimes(1);
    rerender(<Lab {...props} topic='time' />);
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.one);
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
      ['set', 293.66, 0],
      ['set', 293.66, 0.68],
      ['set', 329.63, 1.36],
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
    rerender(<Lab {...props} checkpoint={() => true} />);
    click(strings.nextTime);
    expect(time()).toBe('12:00');
  });

  it('keeps coding prompts aligned with the Run button label', () => {
    expect(strings.coding.text.toLowerCase()).toContain('press run');
    expect(strings.coding.text.toLowerCase()).not.toContain('press play');
    expect(strings.codingRocks.text.toLowerCase()).toContain('press run');
    expect(strings.codingRocks.text.toLowerCase()).not.toContain('press play');
    expect(strings.full.text.toLowerCase()).toContain('press run');
  });

  it('moves by whole hours only for ages 3 to 5', () => {
    const { speak } = open('time', 'band-3-5');
    expect(screen.queryByRole('button', { name: strings.half.text })).toBeNull();
    expect(screen.queryByRole('button', { name: strings.quarter.text })).toBeNull();
    expect(screen.queryByRole('button', { name: strings.back.text })).toBeNull();
    click(strings.hour);
    expect(time()).toBe('1:00');
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.clockMatch);
    click(strings.nextTime);
    expect(time()).toBe('1:00');
    click(strings.hour);
    click(strings.hour);
    expect(time()).toBe('3:00');
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.clockMatch);
    click(strings.reset);
    expect(time()).toBe('1:00');
  });

  it('moves by hours and half hours for ages 6 to 8 and sets both hands between hour marks', () => {
    const { speak } = open('time', 'band-6-8');
    expect(screen.queryByRole('button', { name: strings.quarter.text })).toBeNull();
    expect(screen.queryByRole('button', { name: strings.back.text })).toBeNull();
    click(strings.half);
    expect(screen.getByRole('status').textContent).toBe('12:30');
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.clockMatch);
    const face = screen.getByRole('img');
    expect(face.querySelector('path[transform="rotate(15)"]')).not.toBeNull();
    click(strings.nextTime);
    click(strings.half);
    expect(screen.getByRole('status').textContent).toBe('1:00');
    click(strings.reset);
    expect(screen.getByRole('status').textContent).toBe('12:30');
    click(strings.nextTime);
    click(strings.half);
    expect(time()).toBe('3:30');
  });

  it('crosses twelve both ways, including a quarter to and a quarter past', () => {
    const { speak } = open('time', 'band-9-12');
    click(strings.half);
    expect(time()).toBe('11:45');
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.clockMatch);
    click(strings.nextTime);
    click(strings.quarter);
    expect(time()).toBe('12:00');
    click(strings.back);
    expect(time()).toBe('11:45');
    click(strings.half);
    expect(time()).toBe('12:15');
    flushSpeech();
    expect(speak).toHaveBeenLastCalledWith(strings.clockMatch);
    click(strings.hour);
    expect(time()).toBe('1:15');
    click(strings.nextTime);
    expect(time()).toBe('4:00');
    click(strings.quarter);
    expect(time()).toBe('4:15');
    click(strings.nextTime);
    expect(time()).toBe('4:30');
    click(strings.quarter);
    expect(time()).toBe('4:45');
    click(strings.nextTime);
    expect(time()).toBe('12:15');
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
});
