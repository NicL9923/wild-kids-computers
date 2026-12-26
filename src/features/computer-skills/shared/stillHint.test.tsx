// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import type { Band } from '../../../core/bands.ts';
import { defineStrings } from '../../../core/strings/defineStrings.ts';
import { useStillHint } from './stillHint.ts';

const testStrings = defineStrings('still-hint-test', {
  prompt: { text: 'Try this.' },
  second: { text: 'Now that.' },
});

afterEach(() => {
  cleanup();
});

function Probe({
  band,
  kit,
  resetKey,
}: {
  band: Band;
  kit: Pick<ActivityKit<unknown>, 'onStill' | 'hint' | 'speak' | 'speakSequence'>;
  resetKey?: string;
}) {
  const active = useStillHint(kit, band, [testStrings.prompt], resetKey);
  return <div data-active={active} />;
}

describe('useStillHint', () => {
  it('repeats the instruction and marks the hint active after onStill fires for ages 3 to 5', () => {
    let fire: (() => void) | null = null;
    const hint = vi.fn<() => void>();
    const speak = vi.fn<() => Promise<void>>(() => Promise.resolve());
    const speakSequence = vi.fn<() => Promise<void>>(() => Promise.resolve());
    const onStill = vi.fn<(cb: () => void) => () => void>((cb) => {
      fire = cb;
      return () => {
        fire = null;
      };
    });
    const kit = { onStill, hint, speak, speakSequence };
    const { container } = render(<Probe band='band-3-5' kit={kit} />);
    expect(container.querySelector('[data-active="false"]')).not.toBeNull();
    expect(onStill).toHaveBeenCalledTimes(1);
    act(() => fire?.());
    expect(container.querySelector('[data-active="true"]')).not.toBeNull();
    expect(hint).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith(testStrings.prompt);
  });

  it('does nothing for older bands', () => {
    const onStill = vi.fn<() => () => void>(() => () => undefined);
    const kit = {
      onStill,
      hint: vi.fn<() => void>(),
      speak: vi.fn<() => Promise<void>>(() => Promise.resolve()),
      speakSequence: vi.fn<() => Promise<void>>(() => Promise.resolve()),
    };
    render(<Probe band='band-6-8' kit={kit} />);
    expect(onStill).not.toHaveBeenCalled();
  });
});
