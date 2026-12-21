// @vitest-environment jsdom
import { act, render, renderHook } from '@testing-library/react';
import { StrictMode, useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createManualScheduler } from '../core/activityKit/scheduler.ts';
import { createScope, type Scope } from '../core/activityKit/scope.ts';
import { createScopeLifetime, useChildScope, useScope } from './useScope.ts';

describe('createScopeLifetime', () => {
  it('cancels everything on close, and opens a fresh scope after, as on a second mount', () => {
    const scheduler = createManualScheduler({ wall: 0 });
    const lifetime = createScopeLifetime(scheduler);
    const ran: string[] = [];
    lifetime.scope.setTimeout(() => ran.push('first'), 10);
    lifetime.close();
    expect(lifetime.scope.disposed).toBe(true);
    lifetime.open();
    expect(lifetime.scope.disposed).toBe(false);
    lifetime.scope.setTimeout(() => ran.push('second'), 10);
    lifetime.scope.requestFrame(() => ran.push('frame'));
    const stop = lifetime.scope.setInterval(() => ran.push('tick'), 7);
    lifetime.scope.own(() => ran.push('cleanup'));
    lifetime.scope.listen(new EventTarget(), 'x', () => undefined);
    scheduler.advance(17);
    stop();
    scheduler.advance(20);
    expect(ran).toEqual(['tick', 'second', 'tick', 'frame']);
    lifetime.close();
    expect(ran.at(-1)).toBe('cleanup');
  });

  it('keeps the open scope when opened twice', () => {
    const scheduler = createManualScheduler({ wall: 0 });
    const lifetime = createScopeLifetime(scheduler);
    const ran: string[] = [];
    lifetime.scope.setTimeout(() => ran.push('kept'), 10);
    lifetime.open();
    scheduler.advance(10);
    expect(ran).toEqual(['kept']);
  });
});

/** A child scope under a parent scope on a manual clock, as an attempt sits in a round. */
function setup() {
  const clock = createManualScheduler({ wall: 0 });
  const parent = createScope(clock);
  const hook = renderHook(() => useChildScope({ scope: parent, clock }));
  return { clock, parent, hook, child: hook.result.current };
}

describe('useChildScope', () => {
  it('runs its timers on the parent clock, and cancels only its own when it unmounts', () => {
    const { clock, parent, hook, child } = setup();
    const ran: string[] = [];
    child.setTimeout(() => ran.push('child, early'), 10);
    child.setTimeout(() => ran.push('child, late'), 30);
    parent.setTimeout(() => ran.push('parent'), 30);
    clock.advance(10);
    hook.unmount();
    clock.advance(30);
    expect(ran).toEqual(['child, early', 'parent']);
  });

  it('stops with the parent, as when the child leaves the activity', () => {
    const { clock, parent, child } = setup();
    const target = new EventTarget();
    const ran: string[] = [];
    child.setTimeout(() => ran.push('child'), 10);
    child.requestFrame(() => ran.push('frame'));
    child.listen(target, 'ping', () => ran.push('listener'));
    child.own(() => ran.push('cleanup'));
    parent.dispose();
    target.dispatchEvent(new Event('ping'));
    clock.advance(30);
    expect(child.disposed).toBe(true);
    expect(ran).toEqual(['cleanup']);
  });

  it('starts disposed when the parent scope is already disposed', () => {
    const clock = createManualScheduler({ wall: 0 });
    const parent = createScope(clock);
    parent.dispose();
    const { result } = renderHook(() => useChildScope({ scope: parent, clock }));
    const ran: string[] = [];
    result.current.own(() => ran.push('late'));
    expect(result.current.disposed).toBe(true);
    expect(ran).toEqual(['late']);
  });

  it('unlinks from the parent when unmounted early', () => {
    const { parent, hook, child } = setup();
    const ran: string[] = [];
    child.own(() => ran.push('cleanup'));
    expect(parent.pending()).toBe(1);
    hook.unmount();
    expect(parent.pending()).toBe(0);
    parent.dispose();
    expect(ran).toEqual(['cleanup']);
  });
});

interface StrictChildProps {
  readonly scope: Scope;
  readonly target: EventTarget;
  readonly events: string[];
  readonly onScope: (scope: Scope) => void;
}

function StrictChild({ scope, target, events, onScope }: StrictChildProps) {
  useEffect(() => {
    onScope(scope);
    scope.setTimeout(() => events.push('timer'), 10);
    scope.listen(target, 'ping', () => events.push('listener'));
    const stopOwn = scope.own(() => events.push('own'));
    return () => stopOwn();
  }, [scope, target, events, onScope]);
  return null;
}

function StrictParent(props: Omit<StrictChildProps, 'scope'>) {
  const scope = useScope();
  return <StrictChild scope={scope} {...props} />;
}

function StrictNestedChild({
  parentScope,
  events,
  onChildScope,
}: {
  readonly parentScope: Scope;
  readonly events: string[];
  readonly onChildScope: (scope: Scope) => void;
}) {
  const child = useChildScope({
    scope: parentScope,
    clock: { now: () => Date.now(), monotonic: () => performance.now() },
  });
  useEffect(() => {
    onChildScope(child);
    child.setTimeout(() => events.push('child-timer'), 10);
    return child.own(() => events.push('child-own'));
  }, [child, events, onChildScope]);
  return null;
}

function StrictNestedParent({
  events,
  onChildScope,
}: {
  readonly events: string[];
  readonly onChildScope: (scope: Scope) => void;
}) {
  const scope = useScope();
  return <StrictNestedChild parentScope={scope} events={events} onChildScope={onChildScope} />;
}

describe('useScope under StrictMode', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens the parent scope before child effects run on remount', () => {
    vi.useFakeTimers();
    const target = new EventTarget();
    const events: string[] = [];
    let latestScope: Scope | undefined;
    const onScope = (scope: Scope) => {
      latestScope = scope;
    };

    const view = render(
      <StrictMode>
        <StrictParent target={target} events={events} onScope={onScope} />
      </StrictMode>,
    );

    expect(latestScope?.disposed).toBe(false);
    events.length = 0;

    act(() => {
      target.dispatchEvent(new Event('ping'));
      vi.advanceTimersByTime(10);
    });
    expect(events).toEqual(['listener', 'timer']);

    view.unmount();
    expect(events).toEqual(['listener', 'timer', 'own']);
    expect(latestScope?.disposed).toBe(true);
  });

  it('keeps nested useChildScope open when mounted with parent useScope under StrictMode', () => {
    vi.useFakeTimers();
    const events: string[] = [];
    let childScope: Scope | undefined;
    const onChildScope = (scope: Scope) => {
      childScope = scope;
    };

    const view = render(
      <StrictMode>
        <StrictNestedParent events={events} onChildScope={onChildScope} />
      </StrictMode>,
    );

    expect(childScope?.disposed).toBe(false);
    events.length = 0;

    act(() => {
      vi.advanceTimersByTime(10);
    });
    expect(events).toEqual(['child-timer']);

    view.unmount();
    expect(events).toEqual(['child-timer', 'child-own']);
    expect(childScope?.disposed).toBe(true);
  });
});
