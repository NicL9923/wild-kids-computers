// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createManualScheduler } from '../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../core/activityKit/scope.ts';
import type { Segment } from '../engine/geometry.ts';
import type { RobotState } from '../engine/interpreter.ts';
import { RobotStage } from './RobotStage.tsx';

afterEach(cleanup);

const CANVAS = { width: 8, height: 5 } as const;
const TWEEN_MS = 200;

function lineEndpoints(container: HTMLElement): { x2: number; y2: number }[] {
  return [...container.querySelectorAll('.rp-drawing line')].map((el) => ({
    x2: Number(el.getAttribute('x2')),
    y2: Number(el.getAttribute('y2')),
  }));
}

function renderStage(initialRobot: RobotState, initialDrawing: readonly Segment[]) {
  const scheduler = createManualScheduler({ wall: 0 });
  const scope = createScope(scheduler);
  const view = render(
    <RobotStage
      canvas={CANVAS}
      robot={initialRobot}
      drawing={initialDrawing}
      target={null}
      finish={null}
      hints={null}
      bump={null}
      tweenMs={TWEEN_MS}
      scope={scope}
      clock={scheduler}
    />,
  );
  const update = (robot: RobotState, drawing: readonly Segment[]) => {
    view.rerender(
      <RobotStage
        canvas={CANVAS}
        robot={robot}
        drawing={drawing}
        target={null}
        finish={null}
        hints={null}
        bump={null}
        tweenMs={TWEEN_MS}
        scope={scope}
        clock={scheduler}
      />,
    );
  };
  return { view, scheduler, update };
}

describe('RobotStage line drawing glide', () => {
  it('animates the new segment on a drawing move and keeps it full during a turn, pen-up move, or edge bump', () => {
    const start: RobotState = { x: 1, y: 1, heading: 90, penDown: true, color: 'blue' };
    const { view, scheduler, update } = renderStage(start, []);

    // Step 1: forward(4) draws segment 0 from (1, 1) to (5, 1).
    const seg0: Segment = { from: { x: 1, y: 1 }, to: { x: 5, y: 1 }, color: 'blue' };
    const afterForward: RobotState = { x: 5, y: 1, heading: 90, penDown: true, color: 'blue' };
    update(afterForward, [seg0]);

    // Mid-glide on step 1: the newly drawn line is still growing behind the robot.
    act(() => {
      scheduler.advance(TWEEN_MS / 2);
    });
    const duringForward = lineEndpoints(view.container);
    expect(duringForward).toHaveLength(1);
    expect(duringForward[0]?.x2).toBeGreaterThan(1);
    expect(duringForward[0]?.x2).toBeLessThan(5);

    // Finish step 1 glide.
    act(() => {
      scheduler.advance(TWEEN_MS);
    });
    expect(lineEndpoints(view.container)).toEqual([{ x2: 5, y2: 1 }]);

    // Step 2: turnRight(90) changes heading without adding a segment.
    const afterTurn: RobotState = { ...afterForward, heading: 180 };
    update(afterTurn, [seg0]);
    act(() => {
      scheduler.advance(TWEEN_MS / 2);
    });
    expect(lineEndpoints(view.container)).toEqual([{ x2: 5, y2: 1 }]);

    // Finish turn, then step 3: pen-up move changes position without adding a segment.
    act(() => {
      scheduler.advance(TWEEN_MS);
    });
    const afterPenUpMove: RobotState = { x: 5, y: 3, heading: 180, penDown: false, color: 'blue' };
    update(afterPenUpMove, [seg0]);
    act(() => {
      scheduler.advance(TWEEN_MS / 2);
    });
    expect(lineEndpoints(view.container)).toEqual([{ x2: 5, y2: 1 }]);

    // Finish move, then step 4: edge bump turns the robot to face the edge without adding a segment.
    act(() => {
      scheduler.advance(TWEEN_MS);
    });
    const afterBumpTurn: RobotState = { ...afterPenUpMove, heading: 90 };
    update(afterBumpTurn, [seg0]);
    act(() => {
      scheduler.advance(TWEEN_MS / 2);
    });
    expect(lineEndpoints(view.container)).toEqual([{ x2: 5, y2: 1 }]);
  });
});
