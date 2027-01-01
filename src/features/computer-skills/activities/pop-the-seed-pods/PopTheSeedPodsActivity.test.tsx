// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { asLookBand } from '../../../../core/bands.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../../activityShell/testing/fakeKit.ts';
import { resetInputKind } from '../../shared/inputKind.ts';
import { pointerIsCoarse } from '../../shared/testing/inputKind.ts';
import { generateLevel } from './level.ts';
import PopTheSeedPodsActivity from './PopTheSeedPodsActivity.tsx';
import { strings } from './strings.ts';

beforeEach(resetInputKind);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show(round?: number) {
  const level = generateLevel(1, 1, 'band-3-5');
  const fake = createFakeKit();
  const view = render(
    <PopTheSeedPodsActivity level={level} band={asLookBand('band-3-5')} kit={fake.kit} round={round} />,
  );
  const pods = () => [...view.container.querySelectorAll<HTMLButtonElement>('.pods-pod')];
  const left = () => view.container.querySelector('.pods-board')?.getAttribute('data-pods-left');
  return { level, fake, view, pods, left };
}

describe('seed pods with a finger', () => {
  beforeEach(pointerIsCoarse);

  it('says tap', () => {
    const { fake } = show();
    expect(fake.calls).toContainEqual({
      call: 'instruction',
      ids: [strings.tapInstruction.id],
      shown: [strings.tapInstruction.id],
      speak: true,
    });
  });

  it('pops every pod with taps that wobble, which a browser does not turn into clicks', () => {
    const { level, pods, left } = show();
    for (const pod of pods()) {
      pod.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
      fireEvent.pointerDown(pod, { pointerId: 1, pointerType: 'touch', clientX: 20, clientY: 20 });
      fireEvent.pointerUp(pod, { pointerId: 1, pointerType: 'touch', clientX: 70, clientY: 60 });
    }
    expect(left()).toBe('0');
    expect(level.pods.length).toBeGreaterThan(0);
  });
});

describe('seed pods with a mouse', () => {
  it('pops on a click, and leaves the words to the shell', () => {
    const { level, fake, pods, left } = show(1);
    const [first] = pods();
    if (first === undefined) throw new Error('No pods');
    fireEvent.click(first, { detail: 1 });
    expect(left()).toBe(String(level.pods.length - 1));
    expect(fake.calls).not.toContainEqual(expect.objectContaining({ call: 'instruction', speak: true }));
  });

  it('pops on a right-button press going down', () => {
    const { level, pods, left } = show(1);
    const [first] = pods();
    if (first === undefined) throw new Error('No pods');
    fireEvent.pointerDown(first, { pointerId: 1, pointerType: 'mouse', button: 2 });
    expect(left()).toBe(String(level.pods.length - 1));
  });

  it('shows the click picture and explains clicking on the first round only', () => {
    const first = show(0);
    expect(first.view.container.querySelector('.pods-click-hint')?.getAttribute('data-kind')).toBe('mouse');
    expect(first.fake.calls).toContainEqual({
      call: 'instruction',
      ids: [strings.instruction.id, strings.clickHow.id],
      shown: [strings.instruction.id],
      speak: true,
    });
    cleanup();
    const second = show(1);
    expect(second.view.container.querySelector('.pods-click-hint')).toBeNull();
  });
});
