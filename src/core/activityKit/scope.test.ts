import { describe, expect, it } from 'vitest';
import { createManualScheduler } from './scheduler.ts';
import { createScope, type ListenerTarget } from './scope.ts';

/** A listener target that records what is attached, standing in for an element. */
function fakeTarget() {
  const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  const target: ListenerTarget & { fire(type: string, event: object): void; count(type: string): number } = {
    addEventListener(type, listener) {
      if (listener === null) return;
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener(type, listener) {
      if (listener !== null) listeners.get(type)?.delete(listener);
    },
    fire(type, event) {
      for (const listener of listeners.get(type) ?? []) {
        // The fake hands each listener the plain object the test gave, standing in for an event.
        if (typeof listener === 'function') Reflect.apply(listener, undefined, [event]);
      }
    },
    count: (type) => listeners.get(type)?.size ?? 0,
  };
  return target;
}

function setup() {
  const scheduler = createManualScheduler({ wall: 0 });
  return { scheduler, scope: createScope(scheduler) };
}

describe('createScope', () => {
  it('runs its timers, frames, and listeners while alive', () => {
    const { scheduler, scope } = setup();
    const target = fakeTarget();
    const ran: string[] = [];
    scope.setTimeout(() => ran.push('timeout'), 10);
    scope.setInterval(() => ran.push('interval'), 10);
    scope.requestFrame(() => ran.push('frame'));
    scope.listen(target, 'keydown', (event: { key: string }) => ran.push(`key ${event.key}`));
    scheduler.advance(20);
    target.fire('keydown', { key: 'a' });
    expect(ran).toEqual(['timeout', 'interval', 'frame', 'interval', 'key a']);
  });

  it('cancels every timer, frame, listener, and owned cleanup on dispose', () => {
    const { scheduler, scope } = setup();
    const target = fakeTarget();
    const ran: string[] = [];
    scope.setTimeout(() => ran.push('timeout'), 10);
    scope.setInterval(() => ran.push('interval'), 10);
    scope.requestFrame(() => ran.push('frame'));
    scope.listen(target, 'pointerdown', () => ran.push('pointer'));
    scope.own(() => ran.push('sound stopped'));

    scope.dispose();
    scheduler.advance(100);
    target.fire('pointerdown', {});

    expect(ran).toEqual(['sound stopped']);
    expect(scheduler.pending()).toBe(0);
    expect(target.count('pointerdown')).toBe(0);
    expect(scope.disposed).toBe(true);
  });

  it('makes every call after dispose a safe no-op, and runs late cleanup at once', () => {
    const { scheduler, scope } = setup();
    const target = fakeTarget();
    scope.dispose();
    const ran: string[] = [];
    const cancels = [
      scope.setTimeout(() => ran.push('timeout'), 1),
      scope.setInterval(() => ran.push('interval'), 1),
      scope.requestFrame(() => ran.push('frame')),
      scope.listen(target, 'click', () => ran.push('click')),
    ];
    scope.own(() => ran.push('late cleanup'));
    // It ran at once, not on some later dispose.
    expect(ran).toEqual(['late cleanup']);
    scheduler.advance(50);
    target.fire('click', {});
    for (const cancel of cancels) cancel();
    scope.dispose();
    expect(ran).toEqual(['late cleanup']);
    expect(target.count('click')).toBe(0);
    expect(scheduler.pending()).toBe(0);
  });

  it('cancels one item early without touching the others', () => {
    const { scheduler, scope } = setup();
    const target = fakeTarget();
    const ran: string[] = [];
    const cancelTimeout = scope.setTimeout(() => ran.push('cancelled'), 10);
    scope.setTimeout(() => ran.push('kept'), 10);
    const stopListening = scope.listen(target, 'click', () => ran.push('click'));
    const stopSound = scope.own(() => ran.push('sound stopped early'));
    cancelTimeout();
    stopListening();
    stopSound();
    stopSound();
    scheduler.advance(10);
    target.fire('click', {});
    scope.dispose();
    expect(ran).toEqual(['sound stopped early', 'kept']);
  });

  it('forgets a timeout and a frame once they ran, so dispose or late cancel does not cancel them again', () => {
    const { scheduler, scope } = setup();
    let timeoutCancels = 0;
    let frameCancels = 0;
    const counting = {
      ...scheduler,
      setTimeout: (callback: () => void, ms: number) => {
        const cancel = scheduler.setTimeout(callback, ms);
        return () => {
          timeoutCancels += 1;
          cancel();
        };
      },
      requestFrame: (callback: (time: number) => void) => {
        const cancel = scheduler.requestFrame(callback);
        return () => {
          frameCancels += 1;
          cancel();
        };
      },
    };
    const tracked = createScope(counting);
    const cancelTimeout = tracked.setTimeout(() => undefined, 5);
    const cancelFrame = tracked.requestFrame(() => undefined);
    scheduler.advance(20);
    cancelTimeout();
    cancelFrame();
    tracked.dispose();
    expect(timeoutCancels).toBe(0);
    expect(frameCancels).toBe(0);
    scope.dispose();
  });

  it('suppresses a sibling frame when an earlier frame disposes the scope', () => {
    const { scheduler } = setup();
    const callbacks: ((time: number) => void)[] = [];
    const snapshotting = {
      ...scheduler,
      requestFrame: (callback: (time: number) => void) => {
        callbacks.push(callback);
        return () => undefined;
      },
    };
    const scope = createScope(snapshotting);
    const ran: string[] = [];
    scope.requestFrame(() => {
      ran.push('a');
      scope.dispose();
    });
    scope.requestFrame(() => {
      ran.push('b');
    });
    for (const callback of callbacks) callback(16);
    expect(ran).toEqual(['a']);
  });

  it('suppresses late timeout, interval, and listener callbacks delivered after dispose', () => {
    const { scheduler } = setup();
    const timeouts: (() => void)[] = [];
    const intervals: (() => void)[] = [];
    let listener: EventListener | undefined;
    const stubbornScheduler = {
      ...scheduler,
      setTimeout: (callback: () => void) => {
        timeouts.push(callback);
        return () => undefined;
      },
      setInterval: (callback: () => void) => {
        intervals.push(callback);
        return () => undefined;
      },
    };
    const stubbornTarget: ListenerTarget = {
      addEventListener: (_type, fn) => {
        if (typeof fn === 'function') listener = fn;
      },
      removeEventListener: () => undefined,
    };
    const scope = createScope(stubbornScheduler);
    const ran: string[] = [];
    scope.setTimeout(() => ran.push('timeout'), 10);
    scope.setInterval(() => ran.push('interval'), 10);
    scope.listen(stubbornTarget, 'click', () => ran.push('listener'));
    scope.dispose();
    for (const cb of timeouts) cb();
    for (const cb of intervals) cb();
    listener?.(new Event('click'));
    expect(ran).toEqual([]);
  });

  it('forgets timeouts and frames that ran, so a long round does not pile them up', () => {
    const { scheduler, scope } = setup();
    for (let i = 0; i < 50; i += 1) {
      scope.setTimeout(() => undefined, i);
      scope.requestFrame(() => undefined);
    }
    scope.setInterval(() => undefined, 10);
    expect(scope.pending()).toBe(101);
    scheduler.advance(100);
    // Only the interval is still owned.
    expect(scope.pending()).toBe(1);
    scope.dispose();
    expect(scope.pending()).toBe(0);
  });

  it('forgets an item cancelled early', () => {
    const { scope } = setup();
    const cancel = scope.setTimeout(() => undefined, 10);
    const stop = scope.own(() => undefined);
    cancel();
    stop();
    expect(scope.pending()).toBe(0);
  });

  it('passes listener options to both add and remove', () => {
    const { scope } = setup();
    const calls: string[] = [];
    const target: ListenerTarget = {
      addEventListener: (type, _listener, options) => calls.push(`add ${type} ${JSON.stringify(options)}`),
      removeEventListener: (type, _listener, options) => calls.push(`remove ${type} ${JSON.stringify(options)}`),
    };
    scope.listen(target, 'wheel', () => undefined, { passive: false, capture: true });
    scope.dispose();
    expect(calls).toEqual([
      'add wheel {"passive":false,"capture":true}',
      'remove wheel {"passive":false,"capture":true}',
    ]);
  });

  it('runs every cleanup even when one throws, then reports the failure', () => {
    const { scope } = setup();
    const ran: string[] = [];
    scope.own(() => ran.push('first'));
    scope.own(() => {
      throw new Error('broken sound');
    });
    scope.own(() => ran.push('third'));
    expect(() => scope.dispose()).toThrow('broken sound');
    expect(ran).toEqual(['first', 'third']);
    expect(() => scope.dispose()).not.toThrow();
  });
});
