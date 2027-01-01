// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  emptyPuzzleBank,
  MAX_SAVED_PUZZLES,
  type SavedPuzzleBank,
} from '../../core/activityKit/deeper/makeForSomeone.ts';
import type { FindTheSlipPuzzle } from '../../core/activityKit/deeper/findTheSlip.ts';
import type { SavedGridMazesState } from '../../core/activityKit/deeper/gridMaze.ts';
import { defineStrings } from '../../core/strings/defineStrings.ts';
import { createFakeKit } from '../testing/fakeKit.ts';
import { CustomMazeMaker } from './CustomMazeMaker.tsx';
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

function MakeForSomeoneHarness({
  kit,
  initialBank,
}: {
  kit: DeeperKit;
  initialBank?: SavedPuzzleBank<{ ok: boolean; tag?: string }>;
}) {
  const [bank, setBank] = useState<SavedPuzzleBank<{ ok: boolean; tag?: string }>>(
    () => initialBank ?? emptyPuzzleBank(),
  );
  const [tag, setTag] = useState('v1');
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
          <span data-bank-count={bank.puzzles.length}>{bank.puzzles.map((p) => p.puzzle.tag ?? p.id).join(',')}</span>
          <button type='button' data-bump-tag='true' onClick={() => setTag('v2')}>
            Edit tag
          </button>
          <button type='button' data-try-bad='true' onClick={() => ctrl.checkAndSave({ ok: false })}>
            Try bad
          </button>
          <button type='button' data-try-good='true' onClick={() => ctrl.checkAndSave({ ok: true, tag })}>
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

  it('MakeForSomeoneFrame blocks unsolvable puzzles without feedback.wrong, checkpoints on save and solve', () => {
    const fake = createFakeKit();
    const view = render(<MakeForSomeoneHarness kit={fake.kit} />);
    fireEvent.click(view.getByText('Try bad'));
    expect(view.container.querySelector('[data-make-error="true"]')).not.toBeNull();
    // Make-mode errors play nudge + speak, never kit.feedback.wrong, hint, or roundComplete.
    expect(fake.calls.some((c) => c.call === 'wrong')).toBe(false);
    expect(fake.calls.some((c) => c.call === 'hint')).toBe(false);
    expect(fake.calls.some((c) => c.call === 'play' && c.name === 'nudge')).toBe(true);
    expect(fake.calls.some((c) => c.call === 'say' && c.ids.includes(demoStrings.badPuzzle.id))).toBe(true);

    fireEvent.click(view.getByText('Try good'));
    expect(view.container.querySelector('[data-make-phase="handoff"]')).not.toBeNull();
    expect(fake.calls.filter((c) => c.call === 'checkpoint')).toHaveLength(1);

    fireEvent.click(mustQuery(view.container, '[data-make-play="true"]'));
    expect(view.container.querySelector('[data-make-phase="play"]')).not.toBeNull();

    fireEvent.click(view.getByText('Solve'));
    expect(view.container.querySelector('[data-make-solved="true"]')).not.toBeNull();
    expect(fake.calls.filter((c) => c.call === 'checkpoint')).toHaveLength(2);
    expect(fake.calls.some((c) => c.call === 'round-complete')).toBe(false);
  });

  it('Change my puzzle updates that puzzle in place instead of saving a second copy', () => {
    const fake = createFakeKit();
    const view = render(<MakeForSomeoneHarness kit={fake.kit} />);
    fireEvent.click(view.getByText('Try good'));
    fireEvent.click(mustQuery(view.container, '[data-make-edit="true"]'));
    expect(mustQuery(view.container, '[data-bank-count]').getAttribute('data-bank-count')).toBe('1');
    expect(mustQuery(view.container, '[data-bank-count]').textContent).toBe('v1');

    fireEvent.click(view.getByText('Edit tag'));
    fireEvent.click(view.getByText('Try good'));
    fireEvent.click(mustQuery(view.container, '[data-make-edit="true"]'));
    expect(mustQuery(view.container, '[data-bank-count]').getAttribute('data-bank-count')).toBe('1');
    expect(mustQuery(view.container, '[data-bank-count]').textContent).toBe('v2');
  });

  it.each([
    ['removing it', ['[data-remove-saved]']],
    ['clearing the shelf', ['[data-clear-saved="true"]', '[data-confirm-clear-yes="true"]']],
    ['removing it, then checking a puzzle that cannot be solved,', ['[data-remove-saved]', '[data-try-bad="true"]']],
  ])('keeps changing the same puzzle after %s is undone', (_name, presses) => {
    const fake = createFakeKit();
    const view = render(<MakeForSomeoneHarness kit={fake.kit} />);
    const press = (selector: string) => fireEvent.click(mustQuery(view.container, selector));
    press('[data-try-good="true"]');
    press('[data-make-edit="true"]');
    for (const selector of presses) press(selector);
    press('[data-make-undo="true"]');
    press('[data-bump-tag="true"]');
    press('[data-try-good="true"]');
    press('[data-make-edit="true"]');

    const saved = mustQuery(view.container, '[data-bank-count]');
    expect(saved.getAttribute('data-bank-count')).toBe('1');
    expect(saved.textContent).toBe('v2');
  });

  it('asks kindly when the shelf is full at 12 and offers undo for Remove and a second step for Clear saved puzzles', () => {
    const fake = createFakeKit();
    const fullBank: SavedPuzzleBank<{ ok: boolean; tag?: string }> = {
      puzzles: Array.from({ length: MAX_SAVED_PUZZLES }, (_, i) => ({
        id: `saved-${String(i + 1)}`,
        createdAt: 1000 + i,
        puzzle: { ok: true, tag: `p${String(i + 1)}` },
      })),
    };
    const view = render(<MakeForSomeoneHarness kit={fake.kit} initialBank={fullBank} />);

    // Trying to save a 13th puzzle says the shelf is full without dropping the oldest.
    fireEvent.click(view.getByText('Try good'));
    expect(view.container.querySelector('[data-make-phase="build"]')).not.toBeNull();
    expect(mustQuery(view.container, '[data-make-error="true"]').textContent).toBe(strings.shelfFull.text);
    expect(mustQuery(view.container, '[data-bank-count]').getAttribute('data-bank-count')).toBe(
      String(MAX_SAVED_PUZZLES),
    );
    expect(fake.calls.some((c) => c.call === 'wrong')).toBe(false);

    // Removing one puzzle shows an undo bar that can bring it back.
    fireEvent.click(mustQuery(view.container, '[data-remove-saved="saved-1"]'));
    expect(mustQuery(view.container, '[data-bank-count]').getAttribute('data-bank-count')).toBe(
      String(MAX_SAVED_PUZZLES - 1),
    );
    expect(view.container.querySelector('[data-make-undo-bar="remove"]')).not.toBeNull();

    fireEvent.click(mustQuery(view.container, '[data-make-undo="true"]'));
    expect(mustQuery(view.container, '[data-bank-count]').getAttribute('data-bank-count')).toBe(
      String(MAX_SAVED_PUZZLES),
    );

    // Clear saved puzzles requires a second step, and also offers Bring them back afterward.
    fireEvent.click(mustQuery(view.container, '[data-clear-saved="true"]'));
    expect(view.container.querySelector('[data-confirm-clear="true"]')).not.toBeNull();
    expect(mustQuery(view.container, '[data-bank-count]').getAttribute('data-bank-count')).toBe(
      String(MAX_SAVED_PUZZLES),
    );

    fireEvent.click(mustQuery(view.container, '[data-confirm-clear-no="true"]'));
    expect(view.container.querySelector('[data-confirm-clear="true"]')).toBeNull();
    expect(mustQuery(view.container, '[data-bank-count]').getAttribute('data-bank-count')).toBe(
      String(MAX_SAVED_PUZZLES),
    );

    fireEvent.click(mustQuery(view.container, '[data-clear-saved="true"]'));
    fireEvent.click(mustQuery(view.container, '[data-confirm-clear-yes="true"]'));
    expect(mustQuery(view.container, '[data-bank-count]').getAttribute('data-bank-count')).toBe('0');
    expect(view.container.querySelector('[data-make-undo-bar="clear"]')).not.toBeNull();

    fireEvent.click(mustQuery(view.container, '[data-make-undo="true"]'));
    expect(mustQuery(view.container, '[data-bank-count]').getAttribute('data-bank-count')).toBe(
      String(MAX_SAVED_PUZZLES),
    );
  });

  it('CustomMazeMaker wall bumps during custom play never call kit.feedback.wrong', () => {
    let saved: SavedGridMazesState = emptyPuzzleBank();
    const fake = createFakeKit<SavedGridMazesState>({
      state: {
        get value() {
          return saved;
        },
        loaded: true,
        update(change) {
          saved = change(saved);
        },
      },
    });
    const view = render(<CustomMazeMaker columns={4} rows={4} critter='rabbit' snack='carrot' kit={fake.kit} />);

    // Build a valid maze with walls at (1,0) and (2,2), save, and start playing.
    fireEvent.click(mustQuery(view.container, '[data-maze-cell="1,0"]'));
    fireEvent.click(mustQuery(view.container, '[data-maze-cell="2,2"]'));
    fireEvent.click(mustQuery(view.container, '[data-make-check="true"]'));
    fireEvent.click(mustQuery(view.container, '[data-make-play="true"]'));

    // Bump into the wall at (1,0) via ArrowRight and off the top edge via ArrowUp.
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'ArrowUp' });

    expect(fake.calls.some((c) => c.call === 'wrong')).toBe(false);
    expect(fake.calls.some((c) => c.call === 'hint')).toBe(false);
    expect(fake.calls.filter((c) => c.call === 'play' && c.name === 'nudge').length).toBeGreaterThanOrEqual(2);
  });
});
