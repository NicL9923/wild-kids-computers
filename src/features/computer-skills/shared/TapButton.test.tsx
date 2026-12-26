// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TapButton } from './TapButton.tsx';

afterEach(cleanup);

function setup() {
  const onTap = vi.fn<(name: string) => void>();
  render(
    <>
      {['pod', 'door'].map((name) => (
        <TapButton key={name} onTap={() => onTap(name)}>
          {name}
        </TapButton>
      ))}
    </>,
  );
  const pod = screen.getByRole('button', { name: 'pod' });
  pod.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  const finger = { pointerId: 1, pointerType: 'touch' };
  return { onTap, pod, finger };
}

describe('a tap', () => {
  it('counts a finger that wobbles on the target, once, with no click from the browser', () => {
    const { onTap, pod, finger } = setup();
    fireEvent.pointerDown(pod, { ...finger, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(pod, { ...finger, clientX: 80, clientY: 70 });
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('counts once when the browser adds its click', () => {
    const { onTap, pod, finger } = setup();
    fireEvent.pointerDown(pod, finger);
    fireEvent.pointerUp(pod, finger);
    fireEvent.click(pod, { detail: 1 });
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('does not count a finger that leaves the target or is taken by the system', () => {
    const { onTap, pod, finger } = setup();
    fireEvent.pointerDown(pod, finger);
    fireEvent.pointerUp(pod, { ...finger, clientX: 300, clientY: 10 });
    fireEvent.pointerDown(pod, finger);
    fireEvent.pointerCancel(pod, finger);
    fireEvent.pointerUp(pod, finger);
    expect(onTap).not.toHaveBeenCalled();
  });

  it('counts a mouse click and a keyboard press', () => {
    const { onTap, pod } = setup();
    fireEvent.pointerDown(pod, { pointerId: 2, pointerType: 'mouse' });
    fireEvent.pointerUp(pod, { pointerId: 2, pointerType: 'mouse' });
    fireEvent.click(pod, { detail: 1 });
    fireEvent.click(pod, { detail: 0 });
    expect(onTap).toHaveBeenCalledTimes(2);
  });

  it('still takes a keyboard press after a finger tap the browser did not click', () => {
    const { onTap, pod, finger } = setup();
    fireEvent.pointerDown(pod, finger);
    fireEvent.pointerUp(pod, finger);
    fireEvent.click(pod, { detail: 0 });
    expect(onTap).toHaveBeenCalledTimes(2);
  });

  it('with anyMouseDown counts right-clicks and mouse slip-offs immediately without double-firing', () => {
    const onTap = vi.fn<() => void>();
    render(
      <TapButton onTap={onTap} anyMouseDown>
        seed
      </TapButton>,
    );
    const seed = screen.getByRole('button', { name: 'seed' });
    fireEvent.pointerDown(seed, { pointerId: 1, pointerType: 'mouse', button: 2 });
    expect(onTap).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(seed, { pointerId: 2, pointerType: 'mouse', button: 0 });
    // Slip off before release: click never fires, still counted once.
    expect(onTap).toHaveBeenCalledTimes(2);
    // Normal mouse click on pointerDown then click: counted once, not twice.
    fireEvent.pointerDown(seed, { pointerId: 3, pointerType: 'mouse', button: 0 });
    fireEvent.click(seed, { detail: 1 });
    expect(onTap).toHaveBeenCalledTimes(3);
  });
});
