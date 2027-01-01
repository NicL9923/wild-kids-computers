// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { emptyPuzzleBank, type SavedPuzzleBank } from '../../core/activityKit/deeper/makeForSomeone.ts';
import type { FindTheSlipPuzzle } from '../../core/activityKit/deeper/findTheSlip.ts';
import { defineStrings } from '../../core/strings/defineStrings.ts';
import { createFakeKit } from '../testing/fakeKit.ts';
import type { DeeperKit } from './deeperKit.ts';
import { FindEveryWayControls } from './FindEveryWayControls.tsx';
import { FindTheSlipStage } from './FindTheSlipStage.tsx';
import { MakeForSomeoneFrame } from './MakeForSomeoneFrame.tsx';
import { strings } from './strings.ts';
import { useFindEveryWay } from './useFindEveryWay.ts';
import { useFindTheSlip } from './useFindTheSlip.ts';
import { useMakeForSomeone } from './useMakeForSomeone.ts';

afterEach(cleanup);

const demoStrings = defineStrings('deeper-test-demo', {
  prompt: { text: 'Find the slip in this work.' },
  badPuzzle: { text: 'Open a path before saving.' },
});

const EXPECTED_WAYS: readonly string[] = ['a', 'b'];

function FindEveryWayHarness({ kit }: { kit: DeeperKit }) {
  const ctrl = useFindEveryWay(kit, { expectedIds: EXPECTED_WAYS });
  return (
    <div>
      <button type='button' data-pick='a' onClick={() => ctrl.submitWay('a')}>
        A
      </button>
      <button type='button' data-pick='b' onClick={() => ctrl.submitWay('b')}>
        B
      </button>
      <button type='button' data-pick='bad' onClick={() => ctrl.submitWay('bad')}>
        Bad
      </button>
      <FindEveryWayControls controller={ctrl} renderFound={(id) => id} />
    </div>
  );
}

function FindTheSlipHarness({ kit }: { kit: DeeperKit }) {
  const puzzle: FindTheSlipPuzzle<string, string> = {
    character: 'owl',
    steps: [
      { id: 's1', meta: 'Step one' },
      { id: 's2', meta: 'Step two' },
    ],
    slipStepId: 's2',
    fixes: [
      { id: 'f1', meta: 'Fix one' },
      { id: 'f2', meta: 'Fix two' },
    ],
    correctFixId: 'f2',
  };
  const ctrl = useFindTheSlip(kit, { puzzle });
  return (
    <FindTheSlipStage
      puzzle={puzzle}
      controller={ctrl}
      kit={kit}
      prompt={demoStrings.prompt}
      renderStep={(step, fixed) => (fixed ? 'Fixed step two' : (step.meta ?? step.id))}
      renderFix={(fix) => fix.meta ?? fix.id}
    />
  );
}

function MakeForSomeoneHarness({ kit }: { kit: DeeperKit }) {
  const [bank, setBank] = useState<SavedPuzzleBank<{ ok: boolean }>>(() => emptyPuzzleBank());
  const ctrl = useMakeForSomeone(kit, {
    bank,
    onSaveBank: setBank,
    validate: (p) => (p.ok ? { ok: true } : { ok: false, reason: 'blocked' as const }),
    reasonMessage: () => demoStrings.badPuzzle,
  });
  return (
    <MakeForSomeoneFrame
      controller={ctrl}
      renderBuilder={(errorLine) => (
        <div>
          {errorLine}
          <button type='button' data-try-bad='true' onClick={() => ctrl.checkAndSave({ ok: false })}>
            Try bad
          </button>
          <button type='button' data-try-good='true' onClick={() => ctrl.checkAndSave({ ok: true })}>
            Try good
          </button>
        </div>
      )}
      renderPlayer={(_entry, onSolved) => (
        <button type='button' data-solve='true' onClick={onSolved}>
          Solve
        </button>
      )}
    />
  );
}

function mustQuery(container: HTMLElement, selector: string): Element {
  const found = container.querySelector(selector);
  if (found === null) throw new Error(`Missing element ${selector}`);
  return found;
}

describe('shell deeper-play UI', () => {
  it('FindEveryWayControls hints gently without counts and completes once every way is found', () => {
    const fake = createFakeKit();
    const view = render(<FindEveryWayHarness kit={fake.kit} />);
    fireEvent.click(view.getByText('A'));
    // Early done press -> gentle hint, no completion
    fireEvent.click(view.getByText(strings.doneButton.text));
    expect(view.container.querySelector('[data-few-hint="b"]')).not.toBeNull();
    expect(fake.calls.some((c) => c.call === 'round-complete')).toBe(false);

    // Find remaining way and press done
    fireEvent.click(view.getByText('B'));
    fireEvent.click(view.getByText(strings.doneButton.text));
    act(() => {
      fake.scheduler.advance(1500);
    });
    expect(fake.calls.some((c) => c.call === 'round-complete')).toBe(true);
  });

  it('FindTheSlipStage walks through finding the slip, picking the fix, and hearing thanks', () => {
    const fake = createFakeKit();
    const view = render(<FindTheSlipHarness kit={fake.kit} />);
    fireEvent.click(mustQuery(view.container, '[data-slip-step="s1"]'));
    expect(view.container.querySelector('[data-slip-phase="find"]')).not.toBeNull();

    fireEvent.click(mustQuery(view.container, '[data-slip-step="s2"]'));
    expect(view.container.querySelector('[data-slip-phase="fix"]')).not.toBeNull();

    fireEvent.click(mustQuery(view.container, '[data-slip-fix="f2"]'));
    expect(view.container.querySelector('[data-slip-fixed="true"]')).not.toBeNull();
    act(() => {
      fake.scheduler.advance(1500);
    });
    expect(fake.calls.some((c) => c.call === 'round-complete')).toBe(true);
  });

  it('MakeForSomeoneFrame blocks unsolvable puzzles, saves solvable ones, hands off, and solves', () => {
    const fake = createFakeKit();
    const view = render(<MakeForSomeoneHarness kit={fake.kit} />);
    fireEvent.click(view.getByText('Try bad'));
    expect(view.container.querySelector('[data-make-error="true"]')).not.toBeNull();

    fireEvent.click(view.getByText('Try good'));
    expect(view.container.querySelector('[data-make-phase="handoff"]')).not.toBeNull();

    fireEvent.click(mustQuery(view.container, '[data-make-play="true"]'));
    expect(view.container.querySelector('[data-make-phase="play"]')).not.toBeNull();

    fireEvent.click(view.getByText('Solve'));
    expect(view.container.querySelector('[data-make-solved="true"]')).not.toBeNull();
  });
});
