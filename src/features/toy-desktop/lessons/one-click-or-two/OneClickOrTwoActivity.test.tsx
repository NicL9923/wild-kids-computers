// @vitest-environment jsdom
import { asLookBand } from '../../../../core/bands.ts';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useMemo } from 'react';
import { createManualScheduler } from '../../../../core/activityKit/scheduler.ts';
import type { SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { fakeLessonKit } from '../harness/fakeLessonKit.ts';
import { LESSON_DONE_PAUSE_MS, LessonDesktop } from '../harness/LessonDesktop.tsx';
import { nodeAtPath } from '../../model/fileSystem.ts';
import { generateLevel } from './level.ts';
import { oneClickSteps } from './steps.ts';
import { strings } from './strings.ts';

const inputState = vi.hoisted(() => ({ touch: false }));
vi.mock('../../../computer-skills/shared/inputKind.ts', () => ({
  useInputKind: () => ({ touch: inputState.touch }),
}));

function Harness({
  level,
  kit,
  touch,
}: {
  level: ReturnType<typeof generateLevel>;
  kit: ReturnType<typeof fakeLessonKit>['kit'];
  touch: boolean;
}) {
  const steps = useMemo(() => oneClickSteps(level, touch), [level, touch]);
  return <LessonDesktop level={level} band={asLookBand('band-6-8')} kit={kit} steps={steps} />;
}

describe('OneClickOrTwoActivity input switching', () => {
  beforeEach(() => {
    inputState.touch = false;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('never strands the round or replays the wrong prompt when switching mouse to touch after selecting', () => {
    const level = generateLevel(12, 2, 'band-6-8');
    const target = nodeAtPath(level.desktop.fs, level.target);
    if (target === undefined) throw new Error('missing target file');
    const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
    const fake = fakeLessonKit(scheduler);
    const instructions: string[] = [];
    const roundComplete = vi.fn<() => void>();
    const kit = {
      ...fake.kit,
      setInstruction: (instruction: SpokenHandle | readonly SpokenHandle[]) => {
        const list: readonly SpokenHandle[] = 'id' in instruction ? [instruction] : instruction;
        instructions.push(list.map((handle) => handle.id).join(' '));
      },
      roundComplete,
    };

    const view = render(<Harness level={level} kit={kit} touch={false} />);
    const item = () => {
      const el = view.container.querySelector<HTMLElement>(`[data-item="${level.target}"] .td-item-open`);
      if (el === null) throw new Error(`missing explorer item for ${level.target}`);
      return el;
    };

    // Mouse mode: one click selects the target and moves to step 1 (open with two clicks).
    fireEvent.click(item(), { detail: 1 });
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('1');
    expect(instructions.at(-1)).toBe(strings.openRainbow.id);

    // Switch to touch mode mid-round. Replay must ask to tap the target, and one tap must finish it.
    inputState.touch = true;
    view.rerender(<Harness level={level} kit={kit} touch={true} />);
    expect(instructions.at(-1)).toBe(strings.tapRainbow.id);

    fireEvent.click(item(), { detail: 1 });
    expect(view.container.querySelector(`[data-app="picture-viewer"]`)).not.toBeNull();
    act(() => {
      scheduler.advance(LESSON_DONE_PAUSE_MS);
    });
    expect(roundComplete).toHaveBeenCalledTimes(1);
  });

  it('keeps the selected target on step 1 when switching touch back to mouse', () => {
    inputState.touch = false;
    const level = generateLevel(12, 2, 'band-6-8');
    const scheduler = createManualScheduler({ wall: Date.UTC(2026, 10, 14) });
    const fake = fakeLessonKit(scheduler);
    const instructions: string[] = [];
    const kit = {
      ...fake.kit,
      setInstruction: (instruction: SpokenHandle | readonly SpokenHandle[]) => {
        const list: readonly SpokenHandle[] = 'id' in instruction ? [instruction] : instruction;
        instructions.push(list.map((handle) => handle.id).join(' '));
      },
    };

    const view = render(<Harness level={level} kit={kit} touch={false} />);
    const item = () => {
      const el = view.container.querySelector<HTMLElement>(`[data-item="${level.target}"] .td-item-open`);
      if (el === null) throw new Error(`missing explorer item for ${level.target}`);
      return el;
    };

    // Select in mouse mode, switch to touch, then switch back to mouse.
    fireEvent.click(item(), { detail: 1 });
    inputState.touch = true;
    view.rerender(<Harness level={level} kit={kit} touch={true} />);
    expect(instructions.at(-1)).toBe(strings.tapRainbow.id);

    inputState.touch = false;
    view.rerender(<Harness level={level} kit={kit} touch={false} />);
    expect(view.container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step')).toBe('1');
    expect(instructions.at(-1)).toBe(strings.openRainbow.id);
  });
});
