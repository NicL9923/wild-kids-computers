// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { asLookBand } from '../../../../core/bands.ts';
import { screenKit } from '../harness/screenKit.ts';
import HowAMessageTravelsActivity from './HowAMessageTravelsActivity.tsx';
import { generateLevel } from './level.ts';
import { pointAlongPath, routeWaypoints, travelDurationMs } from './networkMap.ts';
import { strings } from './strings.ts';

function clickEl(selector: string): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`Missing ${selector}`);
  fireEvent.click(el);
}

function makeTestKit(reducedMotion: boolean) {
  const {
    kit: baseKit,
    scheduler,
    heard,
  } = screenKit('how-a-message-travels', {
    lookBand: 'band-9-12',
    contentBand: 'band-9-12',
  });
  const kit = new Proxy(baseKit, {
    get(target, prop, receiver) {
      if (prop === 'clock') return scheduler;
      if (prop === 'reducedMotion') return reducedMotion;
      return Reflect.get(target, prop, receiver) as unknown;
    },
  });
  return { kit, scheduler, heard };
}

describe('HowAMessageTravelsActivity', () => {
  afterEach(() => {
    cleanup();
  });

  it('draws sender, routers, receiver, and cable states, and animates packets along the chosen route', () => {
    const level = generateLevel(12, 3, 'band-9-12');
    const openRoute = level.routes.find((r) => !r.blocked);
    const blockedRoute = level.routes.find((r) => r.blocked);
    if (openRoute === undefined || blockedRoute === undefined) throw new Error('Expected open and blocked routes');

    const { kit, scheduler } = makeTestKit(false);
    render(<HowAMessageTravelsActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    clickEl('[data-action="split-packets"]');
    expect(document.querySelector('[data-testid="hmt-network-svg"]')).not.toBeNull();
    expect(document.querySelector('[data-testid="hmt-sender"]')).not.toBeNull();
    expect(document.querySelector('[data-testid="hmt-receiver"]')).not.toBeNull();
    expect(document.querySelector(`[data-cable="${openRoute.id}"][data-state="open"]`)).not.toBeNull();
    expect(document.querySelector(`[data-cable="${blockedRoute.id}"][data-state="blocked"]`)).not.toBeNull();

    // Picking an open route launches packet #1 in flight along that route.
    clickEl(`[data-route="${openRoute.id}"]`);
    const flying = document.querySelector<HTMLElement>('[data-packet-in-flight="1"]');
    expect(flying).not.toBeNull();
    expect(flying?.getAttribute('data-route-id')).toBe(openRoute.id);
    expect(document.querySelector('[data-arrived-packet="1"]')).toBeNull();

    // Mid-flight, the packet has moved rightward away from Sender.
    const startLeft = Number.parseFloat(flying?.style.left ?? '0');
    const halfFrames = Math.max(1, Math.round(travelDurationMs(openRoute.hops) / 32));
    act(() => {
      scheduler.stepFrames(halfFrames);
    });
    const midFlying = document.querySelector<HTMLElement>('[data-packet-in-flight="1"]');
    const midLeft = Number.parseFloat(midFlying?.style.left ?? '0');
    expect(midLeft).toBeGreaterThan(startLeft);

    // Once travel completes, the packet lands in the Receiver station.
    act(() => {
      scheduler.stepFrames(halfFrames + 15);
    });
    expect(document.querySelector('[data-packet-in-flight="1"]')).toBeNull();
    expect(document.querySelector('[data-arrived-packet="1"]')).not.toBeNull();
  });

  it('jumps packets straight to the receiver under reduced motion without sliding frames', () => {
    const level = generateLevel(12, 1, 'band-9-12');
    const openRoute = level.routes[0];
    if (openRoute === undefined) throw new Error('Expected route');

    const { kit } = makeTestKit(true);
    render(<HowAMessageTravelsActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    clickEl('[data-action="split-packets"]');
    clickEl(`[data-route="${openRoute.id}"]`);

    expect(document.querySelector('[data-packet-in-flight]')).toBeNull();
    expect(document.querySelector('[data-arrived-packet="1"]')).not.toBeNull();
  });

  it('interpolates waypoints cleanly from sender to receiver', () => {
    const route = { id: 'south', hops: 3, blocked: false, capacity: null } as const;
    const waypoints = routeWaypoints(route, 2, 3);
    expect(pointAlongPath(waypoints, 0)).toEqual(waypoints[0]);
    expect(pointAlongPath(waypoints, 1)).toEqual(waypoints[waypoints.length - 1]);
    const mid = pointAlongPath(waypoints, 0.5);
    expect(mid.x).toBeGreaterThan(20);
    expect(mid.x).toBeLessThan(80);
  });

  it('keeps inbox order honest and avoids saying out of order when packets genuinely arrive 1..N', () => {
    const level = generateLevel(12, 1, 'band-9-12');
    const fastRoute = level.routes.find((r) => r.hops === 1);
    const slowRoute = level.routes.find((r) => r.hops === 3);
    if (fastRoute === undefined || slowRoute === undefined) throw new Error('Expected fast and slow routes');

    const { kit, heard } = makeTestKit(true);
    render(<HowAMessageTravelsActivity level={level} band={asLookBand('band-9-12')} kit={kit} />);

    clickEl('[data-action="split-packets"]');
    // Send packets 1, 2, 3 on the fast route and packet 4 on the slow route -> genuine 1, 2, 3, 4 arrival.
    clickEl(`[data-route="${fastRoute.id}"]`);
    clickEl(`[data-route="${fastRoute.id}"]`);
    clickEl(`[data-route="${fastRoute.id}"]`);
    clickEl(`[data-route="${slowRoute.id}"]`);

    expect(document.querySelector('.hmt-stage')?.getAttribute('data-phase')).toBe('rebuild');
    const inboxNums = Array.from(document.querySelectorAll<HTMLElement>('[data-packet]')).map((el) =>
      Number(el.getAttribute('data-packet')),
    );
    expect(inboxNums).toEqual([1, 2, 3, 4]);
    expect(heard.instruction).toEqual([strings.rebuildInstructionInOrder.id]);
    expect(heard.instruction).not.toContain(strings.rebuildInstruction.id);
  });
});
