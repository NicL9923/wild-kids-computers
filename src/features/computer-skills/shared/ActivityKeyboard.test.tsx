// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../activityShell/testing/fakeKit.ts';
import { ActivityKeyboard, useKeyboardFace } from './ActivityKeyboard.tsx';
import { resetBoardLayout } from './boardLayout.ts';
import { resetInputKind } from './inputKind.ts';
import { pointerIsCoarse } from './testing/inputKind.ts';

beforeEach(() => {
  resetInputKind();
  resetBoardLayout();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const fake = createFakeKit();

function Board({ wrong = 0, char = 'a' }: { wrong?: number; char?: string }) {
  const face = useKeyboardFace(false, char, wrong);
  const place = face.layout.placeOf(char);
  return (
    <ActivityKeyboard
      face={face}
      keys='letters'
      label='keyboard'
      kit={fake.kit}
      marks={place === null ? {} : { [place.code]: 'target' }}
      onStroke={() => undefined}
    />
  );
}

const onScreen = (container: HTMLElement) => container.querySelector('button[data-key="KeyA"]') !== null;

describe('which keyboard shows', () => {
  it('shows the picture with a mouse', () => {
    const { container } = render(<Board />);
    expect(onScreen(container)).toBe(false);
    expect(container.querySelector('svg.keypic')).not.toBeNull();
  });

  it('shows keys to tap on a touch device, and the picture once a real key is pressed', () => {
    pointerIsCoarse();
    const { container } = render(<Board />);
    expect(onScreen(container)).toBe(true);
    act(() => {
      fireEvent.keyDown(window, { key: 'a', code: 'KeyA' });
    });
    expect(onScreen(container)).toBe(false);
  });

  it('brings the keys back when a finger taps the picture, as after the keyboard is taken away', () => {
    pointerIsCoarse();
    const { container } = render(<Board />);
    act(() => {
      fireEvent.keyDown(window, { key: 'a', code: 'KeyA' });
    });
    const picture = container.querySelector('.activity-keyboard');
    if (picture === null) throw new Error('No keyboard');
    fireEvent.pointerDown(picture, { pointerType: 'touch', pointerId: 1 });
    expect(onScreen(container)).toBe(true);
  });

  it('shows keys to tap when a finger touches a laptop screen', () => {
    const { container } = render(<Board />);
    act(() => {
      fireEvent.pointerDown(window, { pointerType: 'touch', pointerId: 1 });
    });
    expect(onScreen(container)).toBe(true);
  });

  it('offers the keys as a way through when a child is stuck with a real keyboard', () => {
    const { container, rerender } = render(<Board />);
    act(() => {
      fireEvent.keyDown(window, { key: 'q', code: 'KeyA' });
    });
    rerender(<Board wrong={4} />);
    expect(onScreen(container)).toBe(false);
    rerender(<Board wrong={5} />);
    expect(onScreen(container)).toBe(true);
  });

  it('offers the keys at once for a character the child’s layout cannot place', () => {
    const { container } = render(<Board char='@' />);
    expect(onScreen(container)).toBe(false);
    // A layout with its own letters beside L, and nothing known to type @.
    act(() => {
      for (const [key, code] of [
        ['ñ', 'Semicolon'],
        ['ç', 'Backslash'],
        ["'", 'Minus'],
        ['-', 'Slash'],
      ]) {
        fireEvent.keyDown(window, { key, code });
      }
    });
    expect(onScreen(container)).toBe(true);
  });

  it('marks the key where the child’s own layout has the letter, and the US place on screen', () => {
    const { container, rerender } = render(<Board />);
    const marked = () => container.querySelector('[data-mark="target"]')?.getAttribute('data-key');
    expect(marked()).toBe('KeyA');
    act(() => {
      fireEvent.keyDown(window, { key: 'q', code: 'KeyA' });
    });
    expect(marked()).toBe('KeyQ');
    rerender(<Board wrong={5} />);
    expect(marked()).toBe('KeyA');
  });
});
