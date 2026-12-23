// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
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

function show() {
  const level = generateLevel(1, 1, 'band-3-5');
  const fake = createFakeKit();
  const view = render(<PopTheSeedPodsActivity level={level} band='band-3-5' kit={fake.kit} />);
  const pods = () => [...view.container.querySelectorAll<HTMLButtonElement>('.pods-pod')];
  const left = () => view.container.querySelector('.pods-board')?.getAttribute('data-pods-left');
  return { level, fake, view, pods, left };
}

describe('seed pods with a finger', () => {
  beforeEach(pointerIsCoarse);

  it('says tap', () => {
    const { fake } = show();
    expect(fake.calls).toContainEqual({ call: 'instruction', ids: [strings.tapInstruction.id], speak: true });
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
    const { level, fake, pods, left } = show();
    const [first] = pods();
    if (first === undefined) throw new Error('No pods');
    fireEvent.click(first, { detail: 1 });
    expect(left()).toBe(String(level.pods.length - 1));
    expect(fake.calls).not.toContainEqual(expect.objectContaining({ call: 'instruction', speak: true }));
  });
});
