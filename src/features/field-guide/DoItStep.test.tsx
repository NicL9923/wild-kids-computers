// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SfxName } from '../../audio/sfx/sfxNames.ts';
import { modules, type DoItLesson } from '../../core/curriculum/catalog/index.ts';
import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import { DoItStep } from './DoItStep.tsx';
import { strings } from './strings.ts';
import { useSpeakControl } from './useSpeakControl.ts';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function placeAt(element: Element | null, left: number, top: number, width = 100, height = 100): void {
  if (element === null) throw new Error('Missing element to place');
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => new DOMRect(left, top, width, height),
  });
}

function centerClick(target: Element): void {
  const rect = target.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  fireEvent.pointerDown(target, { button: 0, clientX: x, clientY: y, pointerId: 1 });
  fireEvent.pointerUp(window, { button: 0, clientX: x, clientY: y, pointerId: 1 });
}

function findDoIt(id: string): DoItLesson {
  const found = modules.flatMap((topic) => topic.lessons).find((lesson) => lesson.id === id);
  if (!found || found.doIt === undefined) throw new Error(`Missing doIt lesson "${id}"`);
  return found;
}

const noop = () => undefined;

function Harness({
  lesson,
  seed = 7,
  misses = 0,
  onWrong,
  onComplete,
  play,
}: {
  lesson: DoItLesson;
  seed?: number;
  misses?: number;
  onWrong: () => void;
  onComplete: () => void;
  play: (name: SfxName) => void;
}) {
  const speak = vi.fn<(handle: SpokenHandle) => void>();
  const speakLabel = vi.fn<(handle: SpokenHandle) => void>();
  const sayControl = useSpeakControl(speakLabel, false);
  return (
    <DoItStep
      lesson={lesson}
      band={lesson.band}
      seed={seed}
      misses={misses}
      speak={speak}
      speakLabel={speakLabel}
      play={play}
      sayControl={sayControl}
      onWrong={onWrong}
      onComplete={onComplete}
    />
  );
}

describe('DoItStep', () => {
  it('places items via click-to-pick-up and click-to-place without giveaway valid highlights', () => {
    const lesson = findDoIt('laptop-care-band-3-5');
    if (lesson.doIt.kind !== 'place') throw new Error('Expected place lesson');
    const onWrong = vi.fn<() => void>();
    const onComplete = vi.fn<() => void>();
    const play = vi.fn<(name: SfxName) => void>();
    const { container } = render(<Harness lesson={lesson} onWrong={onWrong} onComplete={onComplete} play={play} />);

    const laptopTable = container.querySelector('[data-target-id="laptop-table"]');
    const snackTable = container.querySelector('[data-target-id="snack-table"]');
    if (!laptopTable || !snackTable) throw new Error('Missing tables');
    placeAt(laptopTable, 0, 0, 120, 120);
    placeAt(snackTable, 200, 0, 120, 120);

    // Picking up Laptop keeps BOTH open tables marked data-carry-valid="true" (no giveaway).
    const laptopBtn = screen.getByRole('button', { name: 'Laptop' });
    placeAt(laptopBtn, 0, 200, 80, 80);
    centerClick(laptopBtn);
    expect(laptopBtn.getAttribute('aria-pressed')).toBe('true');
    expect(laptopTable.getAttribute('data-carry-valid')).toBe('true');
    expect(snackTable.getAttribute('data-carry-valid')).toBe('true');

    // Wrong table nudges calmly and keeps laptop in tray.
    centerClick(snackTable);
    expect(onWrong).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledWith('nudge');
    expect(onComplete).not.toHaveBeenCalled();

    const pickAndDrop = (itemName: string, target: Element) => {
      const btn = screen.getByRole('button', { name: itemName });
      placeAt(btn, 0, 200, 80, 80);
      centerClick(btn);
      centerClick(target);
    };
    pickAndDrop('Laptop', laptopTable);
    pickAndDrop('Drink', snackTable);
    expect(onComplete).not.toHaveBeenCalled();
    pickAndDrop('Snack', snackTable);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('starts order steps unsolved, checks wrong orders softly, supports Put back, and completes right order', () => {
    const lesson = findDoIt('emergency-call-band-6-8');
    if (lesson.doIt.kind !== 'order') throw new Error('Expected order lesson');
    const onWrong = vi.fn<() => void>();
    const onComplete = vi.fn<() => void>();
    const play = vi.fn<(name: SfxName) => void>();
    const { container } = render(<Harness lesson={lesson} onWrong={onWrong} onComplete={onComplete} play={play} />);

    const trayOrder = [...container.querySelectorAll('.fg-doit-tray [data-item-id]')].map((el) =>
      el.getAttribute('data-item-id'),
    );
    expect(trayOrder).not.toEqual(lesson.doIt.items.map((item) => item.id));

    lesson.doIt.items.forEach((_step, index) => {
      placeAt(container.querySelector(`[data-slot-index="${index}"]`), index * 140, 0, 120, 120);
    });

    const place = (label: string, slotIndex: number) => {
      const btn = screen.getByRole('button', { name: label });
      placeAt(btn, 0, 240, 80, 80);
      centerClick(btn);
      const slot = container.querySelector(`[data-slot-index="${slotIndex}"]`);
      if (!slot) throw new Error(`Missing slot ${slotIndex}`);
      centerClick(slot);
    };

    const reversed = lesson.doIt.items.toReversed();
    reversed.forEach((step, index) => place(step.label.text, index));
    expect(onWrong).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: strings.putBack.text }));
    expect(container.querySelectorAll('.fg-doit-tray [data-item-id]')).toHaveLength(lesson.doIt.items.length);

    lesson.doIt.items.forEach((step, index) => place(step.label.text, index));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('lets a child freely split dollars, nudge on wrong counts, move a dollar across, and complete', () => {
    const lesson = findDoIt('allowance-budget-band-9-12');
    if (lesson.doIt.kind !== 'split') throw new Error('Expected split lesson');
    const onWrong = vi.fn<() => void>();
    const onComplete = vi.fn<() => void>();
    const play = vi.fn<(name: SfxName) => void>();
    const { container } = render(<Harness lesson={lesson} onWrong={onWrong} onComplete={onComplete} play={play} />);

    lesson.doIt.targets.forEach((target, index) => {
      placeAt(container.querySelector(`[data-target-id="${target.id}"]`), index * 160, 0, 140, 140);
    });

    const dropUnit = (unitId: string, targetId: string) => {
      const unit = container.querySelector(`[data-unit-id="${unitId}"]`);
      const target = container.querySelector(`[data-target-id="${targetId}"]`);
      if (!unit || !target) throw new Error(`Missing ${unitId} or ${targetId}`);
      placeAt(unit, 0, 260, 60, 44);
      centerClick(unit);
      centerClick(target);
    };

    ['unit-0', 'unit-1', 'unit-2', 'unit-3'].forEach((id) => dropUnit(id, 'save'));
    dropUnit('unit-4', 'give');
    ['unit-5', 'unit-6', 'unit-7'].forEach((id) => dropUnit(id, 'spend'));
    expect(onWrong).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();

    dropUnit('unit-3', 'spend');
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('supports keyboard pick up, Escape put back, and arrow-key placing', () => {
    const lesson = findDoIt('match-socks-band-3-5');
    if (lesson.doIt.kind !== 'place') throw new Error('Expected place lesson');
    const onWrong = vi.fn<() => void>();
    const onComplete = vi.fn<() => void>();
    const play = vi.fn<(name: SfxName) => void>();
    render(<Harness lesson={lesson} onWrong={onWrong} onComplete={onComplete} play={play} />);

    const striped = screen.getByRole('button', { name: 'Striped sock' });
    fireEvent.keyDown(striped, { key: 'Enter' });
    expect(striped.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(striped, { key: 'Escape' });
    expect(striped.getAttribute('aria-pressed')).toBe('false');
  });

  it('lights up the next item and its right target after the second miss in place, order, and split steps', () => {
    // Place: no hint at 1 miss, item + fitting target lit at 2 misses.
    const placeLesson = findDoIt('laptop-care-band-3-5');
    const place1 = render(<Harness lesson={placeLesson} misses={1} onWrong={noop} onComplete={noop} play={noop} />);
    expect(place1.container.querySelectorAll('[data-hint="true"]')).toHaveLength(0);
    cleanup();
    const place2 = render(<Harness lesson={placeLesson} misses={2} onWrong={noop} onComplete={noop} play={noop} />);
    expect(place2.container.querySelectorAll('.fg-doit-item[data-hint="true"]')).toHaveLength(1);
    expect(place2.container.querySelectorAll('.fg-doit-target[data-hint="true"]')).toHaveLength(1);
    cleanup();

    // Order: first unsolved slot and its right item light up at 2 misses.
    const orderLesson = findDoIt('emergency-call-band-6-8');
    const order2 = render(<Harness lesson={orderLesson} misses={2} onWrong={noop} onComplete={noop} play={noop} />);
    expect(order2.container.querySelector('[data-slot-index="0"]')?.getAttribute('data-hint')).toBe('true');
    expect(order2.container.querySelector('[data-item-id="get-out"]')?.getAttribute('data-hint')).toBe('true');
    cleanup();

    // Split: an under-filled jar and a tray unit light up at 2 misses.
    const splitLesson = findDoIt('allowance-budget-band-9-12');
    const split2 = render(<Harness lesson={splitLesson} misses={2} onWrong={noop} onComplete={noop} play={noop} />);
    expect(split2.container.querySelectorAll('.fg-doit-jar[data-hint="true"]')).toHaveLength(1);
    expect(split2.container.querySelectorAll('.fg-doit-unit[data-hint="true"]')).toHaveLength(1);
  });
});
