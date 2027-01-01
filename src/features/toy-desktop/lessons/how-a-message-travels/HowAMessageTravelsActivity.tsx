import { useEffect, useRef, useState } from 'react';
import { useCarry } from '../../../../activityShell/carry/useCarry.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, feedback } from '../../../../core/strings/shared/index.ts';
import { isTalkative } from '../harness/talkative.ts';
import {
  arrivalOrder,
  isInSequenceOrder,
  type MessageTravelLevel,
  type PacketPiece,
  type RouteId,
  type RouteSpec,
} from './level.ts';
import { DROP_PROGRESS, pointAlongPath, routeWaypoints, svgPoints, travelDurationMs } from './networkMap.ts';
import { strings } from './strings.ts';
import '../harness/screenLesson.css';
import './howAMessageTravels.css';

const FINISH_PAUSE_MS = 1800;
const TRIES_BEFORE_HINT = 2;
const QUESTION_MARK = '?';

const ROUTE_LABELS: Readonly<Record<RouteId, SpokenHandle>> = {
  north: strings.routeNorth,
  middle: strings.routeMiddle,
  south: strings.routeSouth,
};

type Phase = 'split' | 'send' | 'resend' | 'rebuild';

interface SentRecord {
  readonly num: number;
  readonly routeId: RouteId;
  readonly hops: 1 | 2 | 3;
  readonly order: number;
}

interface FlightPacket {
  readonly id: number;
  readonly piece: PacketPiece;
  readonly routeId: RouteId;
  readonly routeIndex: number;
  readonly hops: 1 | 2 | 3;
  readonly startMs: number;
  readonly durationMs: number;
  readonly dropped: boolean;
  readonly progress: number;
}

interface DroppedMarker {
  readonly piece: PacketPiece;
  readonly routeId: RouteId;
  readonly routeIndex: number;
}

function packetTag(num: number, total: number): string {
  return `#${String(num)}/${String(total)}`;
}

function RouterGlyph({ blocked, full }: { readonly blocked: boolean; readonly full: boolean }) {
  return (
    <svg className='hmt-router-svg' viewBox='0 0 64 46' aria-hidden='true'>
      <line x1='18' y1='16' x2='14' y2='4' className='hmt-router-antenna' />
      <line x1='46' y1='16' x2='50' y2='4' className='hmt-router-antenna' />
      <circle cx='14' cy='4' r='2.5' className='hmt-router-tip' />
      <circle cx='50' cy='4' r='2.5' className='hmt-router-tip' />
      <rect x='6' y='15' width='52' height='24' rx='6' className='hmt-router-body' />
      <circle cx='16' cy='27' r='3.5' className={blocked || full ? 'hmt-router-led-off' : 'hmt-router-led-on'} />
      <circle cx='27' cy='27' r='3.5' className={blocked ? 'hmt-router-led-off' : 'hmt-router-led-on'} />
      <rect x='36' y='24' width='16' height='6' rx='2' className='hmt-router-ports' />
      {blocked && (
        <g className='hmt-router-block-x'>
          <circle cx='32' cy='27' r='11' className='hmt-block-badge' />
          <line x1='27' y1='22' x2='37' y2='32' className='hmt-block-stroke' />
          <line x1='37' y1='22' x2='27' y2='32' className='hmt-block-stroke' />
        </g>
      )}
    </svg>
  );
}

function ComputerGlyph() {
  return (
    <svg className='hmt-station-svg' viewBox='0 0 56 44' aria-hidden='true'>
      <rect x='6' y='4' width='44' height='28' rx='4' className='hmt-monitor-frame' />
      <rect x='10' y='8' width='36' height='20' rx='2' className='hmt-monitor-screen' />
      <rect x='22' y='32' width='12' height='5' className='hmt-monitor-stand' />
      <rect x='14' y='37' width='28' height='4' rx='2' className='hmt-monitor-stand' />
    </svg>
  );
}

/**
 * How a message travels: splits a picture into numbered packets, sends them across a full-stage
 * network map of sender, routers, cables, and receiver (animating packets along the chosen route
 * or jumping under reduced motion), resends a dropped packet, and rebuilds the scrambled arriving
 * packets into the picture frame using useCarry.
 */
export default function HowAMessageTravelsActivity({ level, band, kit }: ActivityProps<MessageTravelLevel>) {
  const [phase, setPhase] = useState<Phase>('split');
  const [sent, setSent] = useState<readonly SentRecord[]>([]);
  const [flights, setFlights] = useState<readonly FlightPacket[]>([]);
  const [arrivedLive, setArrivedLive] = useState<readonly PacketPiece[]>([]);
  const [droppedOnWire, setDroppedOnWire] = useState<DroppedMarker | null>(null);
  const [inboxOrder, setInboxOrder] = useState<readonly number[]>([]);
  const [placed, setPlaced] = useState<Readonly<Record<number, number>>>({});
  const [lit, setLit] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const tries = useRef(0);
  const nextFlightId = useRef(1);
  const flightsRef = useRef<readonly FlightPacket[]>([]);
  const arrivedLiveRef = useRef<readonly PacketPiece[]>([]);
  const frameCancelRef = useRef<(() => void) | null>(null);
  const pendingSendEndRef = useRef<readonly SentRecord[] | null>(null);
  const routeButtonsRef = useRef<Partial<Record<RouteId, HTMLButtonElement | null>>>({});
  const skipNextRouteClickRef = useRef<RouteId | null>(null);

  const talkative = isTalkative(band);
  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

  const arrivedInOrder = isInSequenceOrder(inboxOrder);

  useEffect(() => {
    switch (phase) {
      case 'split':
        kit.setInstruction(strings.instruction);
        break;
      case 'send':
        kit.setInstruction(strings.sendInstruction);
        break;
      case 'resend':
        kit.setInstruction(strings.resendInstruction);
        break;
      case 'rebuild':
        kit.setInstruction(arrivedInOrder ? strings.rebuildInstructionInOrder : strings.rebuildInstruction);
        break;
    }
  }, [phase, arrivedInOrder, kit]);

  useEffect(
    () => () => {
      frameCancelRef.current?.();
      frameCancelRef.current = null;
    },
    [],
  );

  const totalPackets = level.packets.length;
  const nextPacket: PacketPiece | undefined = level.packets[sent.length];
  const openRoutes = level.routes.filter((r) => !r.blocked);
  const routeUsage = (id: RouteId) => sent.filter((s) => s.routeId === id).length;

  function finishSendPhase(allSent: readonly SentRecord[], liveArrived?: readonly PacketPiece[]): void {
    const dropped = level.dropPacketNum;
    const delivered = dropped === null ? allSent : allSent.filter((s) => s.num !== dropped);
    const order =
      liveArrived !== undefined && liveArrived.length === delivered.length
        ? liveArrived.map((piece) => piece.num)
        : arrivalOrder(delivered);
    setInboxOrder(order);
    setPhase(dropped !== null ? 'resend' : 'rebuild');
  }

  function startFlightLoop(): void {
    if (frameCancelRef.current !== null) return;
    const tick = (): void => {
      frameCancelRef.current = null;
      const now = kit.clock.monotonic();
      const stillFlying: FlightPacket[] = [];
      const newlyArrived: PacketPiece[] = [];
      let newlyDropped: DroppedMarker | null = null;

      for (const flight of flightsRef.current) {
        const elapsed = Math.max(0, now - flight.startMs);
        const progress = Math.min(1, elapsed / flight.durationMs);
        if (flight.dropped && progress >= DROP_PROGRESS) {
          newlyDropped = { piece: flight.piece, routeId: flight.routeId, routeIndex: flight.routeIndex };
          continue;
        }
        if (!flight.dropped && progress >= 1) {
          newlyArrived.push(flight.piece);
          continue;
        }
        stillFlying.push({ ...flight, progress });
      }

      flightsRef.current = stillFlying;
      setFlights(stillFlying);
      if (newlyArrived.length > 0) {
        const nextArrived = [...arrivedLiveRef.current, ...newlyArrived];
        arrivedLiveRef.current = nextArrived;
        setArrivedLive(nextArrived);
      }
      if (newlyDropped !== null) {
        setDroppedOnWire(newlyDropped);
      }

      if (stillFlying.length > 0) {
        frameCancelRef.current = kit.scope.requestFrame(tick);
      } else if (pendingSendEndRef.current !== null) {
        const completed = pendingSendEndRef.current;
        pendingSendEndRef.current = null;
        finishSendPhase(completed, arrivedLiveRef.current);
      }
    };
    frameCancelRef.current = kit.scope.requestFrame(tick);
  }

  function splitPicture(button: HTMLElement): void {
    if (phase !== 'split') return;
    kit.feedback.correct({ at: button });
    setPhase('send');
  }

  function sendOnRoute(route: RouteSpec, button: HTMLElement | undefined): void {
    if (phase !== 'send' || nextPacket === undefined) return;
    if (route.blocked) {
      tries.current += 1;
      kit.feedback.wrong({ at: button, say: strings.routeBlockedNudge });
      if (tries.current >= TRIES_BEFORE_HINT && openRoutes[0] !== undefined) {
        setLit(`route:${openRoutes[0].id}`);
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    const usedOnRoute = routeUsage(route.id);
    if (route.capacity !== null && usedOnRoute >= route.capacity) {
      tries.current += 1;
      kit.feedback.wrong({ at: button, say: strings.routeFullNudge });
      const freeRoute = openRoutes.find((r) => r.capacity === null || routeUsage(r.id) < r.capacity);
      if (tries.current >= TRIES_BEFORE_HINT && freeRoute !== undefined) {
        setLit(`route:${freeRoute.id}`);
        kit.hint(feedback.hereItIs);
      }
      return;
    }

    // Encourage splitting across at least two open routes when sending the last packet.
    const isLast = sent.length + 1 === totalPackets;
    const routesUsedSoFar = new Set(sent.map((s) => s.routeId));
    if (isLast && openRoutes.length >= 2 && routesUsedSoFar.size === 1 && routesUsedSoFar.has(route.id)) {
      const alt = openRoutes.find((r) => r.id !== route.id && (r.capacity === null || routeUsage(r.id) < r.capacity));
      if (alt !== undefined) {
        setLit(`route:${alt.id}`);
        void kit.speak(strings.useSecondRouteNudge);
        return;
      }
    }

    tries.current = 0;
    setLit(null);
    kit.play('pop');
    const nextSent: SentRecord[] = [
      ...sent,
      { num: nextPacket.num, routeId: route.id, hops: route.hops, order: sent.length },
    ];
    setSent(nextSent);

    const routeIndex = level.routes.findIndex((r) => r.id === route.id);
    const isDropped = nextPacket.num === level.dropPacketNum;

    if (kit.reducedMotion) {
      // Under reduced motion packets jump straight to their destination without sliding along cables.
      if (isDropped) {
        setDroppedOnWire({ piece: nextPacket, routeId: route.id, routeIndex });
      } else {
        const nextArrived = [...arrivedLiveRef.current, nextPacket];
        arrivedLiveRef.current = nextArrived;
        setArrivedLive(nextArrived);
      }
      if (nextSent.length === totalPackets) {
        finishSendPhase(nextSent);
      }
      return;
    }

    const flight: FlightPacket = {
      id: nextFlightId.current,
      piece: nextPacket,
      routeId: route.id,
      routeIndex,
      hops: route.hops,
      startMs: kit.clock.monotonic(),
      durationMs: travelDurationMs(route.hops),
      dropped: isDropped,
      progress: 0,
    };
    nextFlightId.current += 1;
    flightsRef.current = [...flightsRef.current, flight];
    setFlights(flightsRef.current);
    if (nextSent.length === totalPackets) {
      pendingSendEndRef.current = nextSent;
    }
    startFlightLoop();
  }

  function resendMissing(button: HTMLElement): void {
    if (phase !== 'resend' || level.dropPacketNum === null) return;
    kit.feedback.correct({ at: button });
    setInboxOrder((current) => [...current, level.dropPacketNum ?? 1]);
    setPhase('rebuild');
  }

  const sendCarry = useCarry<string, RouteId>(kit, {
    kind: 'targets',
    accepts: () => phase === 'send' && nextPacket !== undefined,
    onDrop: (_packetId, routeId) => {
      const route = level.routes.find((r) => r.id === routeId);
      if (route === undefined) return;
      skipNextRouteClickRef.current = routeId;
      kit.scope.setTimeout(() => {
        if (skipNextRouteClickRef.current === routeId) skipNextRouteClickRef.current = null;
      }, 0);
      sendOnRoute(route, routeButtonsRef.current[routeId] ?? undefined);
    },
  });

  const carry = useCarry<string, string>(kit, {
    kind: 'targets',
    accepts: (_packetId, slotId) => phase === 'rebuild' && !done && placed[Number(slotId)] === undefined,
    onDrop: (packetId, slotId) => {
      const packetNum = Number(packetId);
      const slotNum = Number(slotId);
      if (phase !== 'rebuild' || done) return;
      if (packetNum !== slotNum) {
        tries.current += 1;
        kit.feedback.wrong({ say: strings.slotMismatchNudge });
        if (tries.current >= TRIES_BEFORE_HINT) {
          setLit(`slot:${String(packetNum)}`);
          kit.hint(feedback.hereItIs);
        }
        return;
      }
      tries.current = 0;
      setLit(null);
      const nextPlaced = { ...placed, [slotNum]: packetNum };
      setPlaced(nextPlaced);
      const finished = Object.keys(nextPlaced).length === totalPackets;
      if (finished) {
        setDone(true);
        kit.feedback.correct({ say: arrivedInOrder ? strings.rebuiltSuccessInOrder : strings.rebuiltSuccess });
        kit.scope.setTimeout(() => kit.roundComplete(), FINISH_PAUSE_MS);
      } else {
        kit.play('snap');
      }
    },
  });

  const unplacedPackets = inboxOrder
    .filter((num) => !Object.values(placed).includes(num))
    .map((num) => level.packets.find((p) => p.num === num))
    .filter((p): p is PacketPiece => p !== undefined);

  const droppedRoute = droppedOnWire === null ? undefined : level.routes[droppedOnWire.routeIndex];
  const droppedPoint =
    droppedOnWire !== null && droppedRoute !== undefined
      ? pointAlongPath(routeWaypoints(droppedRoute, droppedOnWire.routeIndex, level.routes.length), DROP_PROGRESS)
      : null;

  return (
    <div className='sl-stage hmt-stage' data-phase={phase} data-resting={done}>
      <section className='sl-window hmt-window' aria-label={t(strings.windowTitle)}>
        <div className='sl-title-bar hmt-title-bar'>
          <span className='hmt-title-group'>
            <Emoji id='map' decorative className='hmt-mini-icon' />
            <span>{t(strings.windowTitle)}</span>
          </span>
          <div className='hmt-step-pills' aria-hidden='true'>
            <span className='hmt-step-pill' data-active={phase === 'split'}>
              {t(strings.senderLabel)}
            </span>
            <span className='hmt-step-pill' data-active={phase === 'send' || phase === 'resend'}>
              {t(strings.routesLabel)}
            </span>
            <span className='hmt-step-pill' data-active={phase === 'rebuild'}>
              {t(strings.receiverLabel)}
            </span>
          </div>
        </div>

        <div className='sl-body hmt-body'>
          {phase === 'split' && (
            <div className='hmt-split-view'>
              <div className='hmt-split-card'>
                <div className='hmt-station-head'>
                  <ComputerGlyph />
                  <span className='hmt-pane-label'>{t(strings.senderLabel)}</span>
                </div>
                <div className='hmt-picture-grid' data-cols={level.columns} data-testid='hmt-whole-picture'>
                  {level.packets.map((piece) => (
                    <div key={piece.num} className='hmt-tile' data-tint={piece.tintIndex}>
                      <Emoji id={piece.emoji} decorative className='hmt-tile-emoji' />
                    </div>
                  ))}
                </div>
              </div>
              <button
                type='button'
                className='sl-button hmt-primary-btn'
                data-action='split-packets'
                data-highlight='true'
                {...sayName(strings.splitButton)}
                onClick={(event) => splitPicture(event.currentTarget)}
              >
                {t(strings.splitButton)}
              </button>
            </div>
          )}

          {phase === 'send' && (
            <section className='hmt-network-map' aria-label={t(strings.networkMapLabel)}>
              <svg
                className='hmt-map-svg'
                viewBox='0 0 1000 500'
                preserveAspectRatio='none'
                aria-hidden='true'
                data-testid='hmt-network-svg'
              >
                {level.routes.map((route, routeIndex) => {
                  const used = routeUsage(route.id);
                  const isFull = route.capacity !== null && used >= route.capacity;
                  const state = route.blocked ? 'blocked' : isFull ? 'full' : 'open';
                  const pts = svgPoints(routeWaypoints(route, routeIndex, level.routes.length));
                  const active = lit === `route:${route.id}` || sendCarry.over === route.id;
                  return (
                    <g key={route.id} data-cable={route.id} data-state={state}>
                      {active && (
                        <polyline
                          points={pts}
                          className='hmt-cable-glow'
                          fill='none'
                          vectorEffect='non-scaling-stroke'
                        />
                      )}
                      <polyline
                        points={pts}
                        className='hmt-cable-line'
                        data-state={state}
                        fill='none'
                        vectorEffect='non-scaling-stroke'
                      />
                    </g>
                  );
                })}
              </svg>

              <div className='hmt-map-columns'>
                <div className='hmt-station hmt-sender-station' data-testid='hmt-sender'>
                  <div className='hmt-station-head'>
                    <ComputerGlyph />
                    <span className='hmt-pane-label'>{t(strings.senderLabel)}</span>
                  </div>
                  <div className='hmt-station-sub'>{t(strings.nextPacketLabel)}</div>
                  {nextPacket !== undefined ? (
                    <button
                      type='button'
                      className='hmt-packet-card hmt-packet-active hmt-packet-draggable'
                      data-tint={nextPacket.tintIndex}
                      data-sending={nextPacket.num}
                      aria-label={`${packetTag(nextPacket.num, totalPackets)} ${t(emojiNames[nextPacket.emoji])}`}
                      {...sendCarry.item(String(nextPacket.num))}
                    >
                      <span className='hmt-packet-num'>{packetTag(nextPacket.num, totalPackets)}</span>
                      <Emoji id={nextPacket.emoji} decorative className='hmt-tile-emoji' />
                    </button>
                  ) : (
                    <div className='hmt-station-empty'>{t(strings.waitingLabel)}</div>
                  )}
                  <div className='hmt-queue-dots' aria-hidden='true'>
                    {level.packets.map((p) => (
                      <span key={p.num} className='hmt-queue-dot' data-sent={sent.some((s) => s.num === p.num)} />
                    ))}
                  </div>
                </div>

                <fieldset
                  className='hmt-routes-lanes'
                  data-count={level.routes.length}
                  aria-label={t(strings.routesLabel)}
                >
                  {level.routes.map((route) => {
                    const used = routeUsage(route.id);
                    const isFull = route.capacity !== null && used >= route.capacity;
                    const targetProps = sendCarry.target(route.id);
                    return (
                      <div key={route.id} className='hmt-route-lane'>
                        <button
                          type='button'
                          ref={(el) => {
                            routeButtonsRef.current[route.id] = el;
                            targetProps.ref(el);
                          }}
                          data-carry-target={targetProps['data-carry-target']}
                          data-carry-valid={targetProps['data-carry-valid']}
                          data-carry-over={targetProps['data-carry-over']}
                          className='hmt-route-btn'
                          data-route={route.id}
                          data-hops={route.hops}
                          data-blocked={route.blocked}
                          data-full={isFull}
                          data-highlight={lit === `route:${route.id}`}
                          {...sayName(ROUTE_LABELS[route.id])}
                          onClick={(event) => {
                            if (skipNextRouteClickRef.current === route.id) {
                              skipNextRouteClickRef.current = null;
                              return;
                            }
                            sendOnRoute(route, event.currentTarget);
                          }}
                        >
                          <span className='hmt-route-top'>
                            <span className='hmt-route-name'>{t(ROUTE_LABELS[route.id])}</span>
                            <span className='hmt-route-status' data-blocked={route.blocked || isFull}>
                              {route.blocked ? t(strings.blockedTag) : isFull ? t(strings.fullTag) : t(strings.openTag)}
                            </span>
                          </span>
                          <span className='hmt-router-chain' aria-hidden='true'>
                            {Array.from({ length: route.hops }, (_, hopIdx) => (
                              <span key={hopIdx} className='hmt-router-node'>
                                <RouterGlyph blocked={route.blocked} full={isFull} />
                                <span className='hmt-router-caption'>{t(strings.routerLabel)}</span>
                              </span>
                            ))}
                          </span>
                          {route.capacity !== null && !route.blocked && (
                            <span className='hmt-capacity-pips' aria-hidden='true'>
                              {Array.from({ length: route.capacity }, (_, slotIdx) => (
                                <span key={slotIdx} className='hmt-capacity-pip' data-used={slotIdx < used} />
                              ))}
                            </span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </fieldset>

                <div className='hmt-station hmt-receiver-station' data-testid='hmt-receiver'>
                  <div className='hmt-station-head'>
                    <ComputerGlyph />
                    <span className='hmt-pane-label'>{t(strings.receiverLabel)}</span>
                  </div>
                  <div className='hmt-arrived-grid'>
                    {arrivedLive.length === 0 ? (
                      <span className='hmt-station-empty'>{t(strings.waitingLabel)}</span>
                    ) : (
                      arrivedLive.map((piece) => (
                        <span
                          key={piece.num}
                          className='hmt-arrived-chip'
                          data-tint={piece.tintIndex}
                          data-arrived-packet={piece.num}
                        >
                          <span className='hmt-arrived-num'>{packetTag(piece.num, totalPackets)}</span>
                          <Emoji id={piece.emoji} decorative className='hmt-arrived-emoji' />
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className='hmt-flight-layer' aria-hidden='true'>
                {flights.map((flight) => {
                  const route = level.routes[flight.routeIndex];
                  if (route === undefined) return null;
                  const pt = pointAlongPath(
                    routeWaypoints(route, flight.routeIndex, level.routes.length),
                    flight.progress,
                  );
                  return (
                    <div
                      key={flight.id}
                      className='hmt-flying-packet'
                      data-packet-in-flight={flight.piece.num}
                      data-route-id={flight.routeId}
                      data-tint={flight.piece.tintIndex}
                      style={{ left: `${String(pt.x)}%`, top: `${String(pt.y)}%` }}
                    >
                      <span className='hmt-arrived-num'>{packetTag(flight.piece.num, totalPackets)}</span>
                      <Emoji id={flight.piece.emoji} decorative className='hmt-arrived-emoji' />
                    </div>
                  );
                })}
                {droppedOnWire !== null && droppedPoint !== null && (
                  <div
                    className='hmt-dropped-chip'
                    data-dropped-packet={droppedOnWire.piece.num}
                    style={{ left: `${String(droppedPoint.x)}%`, top: `${String(droppedPoint.y)}%` }}
                  >
                    <span className='hmt-arrived-num'>{packetTag(droppedOnWire.piece.num, totalPackets)}</span>
                    <span>{t(strings.lostOnWireTag)}</span>
                  </div>
                )}
              </div>
            </section>
          )}

          {phase === 'resend' && (
            <div className='hmt-resend-view'>
              <output className='hmt-lost-banner' data-testid='hmt-lost-banner'>
                {t(strings.packetLostBanner)}
              </output>
              <div className='hmt-inbox-strip'>
                {level.packets.map((piece) => {
                  const missing = piece.num === level.dropPacketNum;
                  return (
                    <div key={piece.num} className='hmt-packet-card' data-tint={piece.tintIndex} data-missing={missing}>
                      <span className='hmt-packet-num'>{packetTag(piece.num, totalPackets)}</span>
                      {missing ? (
                        <span className='hmt-missing-q' aria-hidden='true'>
                          {QUESTION_MARK}
                        </span>
                      ) : (
                        <Emoji id={piece.emoji} decorative className='hmt-tile-emoji' />
                      )}
                    </div>
                  );
                })}
              </div>
              <button
                type='button'
                className='sl-button hmt-primary-btn'
                data-action='resend-missing'
                data-highlight='true'
                {...sayName(strings.resendButton)}
                onClick={(event) => resendMissing(event.currentTarget)}
              >
                {t(strings.resendButton)}
              </button>
            </div>
          )}

          {phase === 'rebuild' && (
            <div className='hmt-rebuild-view'>
              <div className='hmt-rebuild-col'>
                <div className='hmt-pane-label'>{t(strings.inboxLabel)}</div>
                <div className='hmt-inbox-tray' data-testid='hmt-inbox'>
                  {unplacedPackets.map((piece) => (
                    <button
                      key={piece.num}
                      type='button'
                      className='hmt-packet-card hmt-packet-draggable'
                      data-tint={piece.tintIndex}
                      data-packet={piece.num}
                      aria-label={`${packetTag(piece.num, totalPackets)} ${t(emojiNames[piece.emoji])}`}
                      {...carry.item(String(piece.num))}
                    >
                      <span className='hmt-packet-num'>{packetTag(piece.num, totalPackets)}</span>
                      <Emoji id={piece.emoji} decorative className='hmt-tile-emoji' />
                    </button>
                  ))}
                </div>
              </div>

              <div className='hmt-rebuild-col'>
                <div className='hmt-pane-label'>{t(strings.frameLabel)}</div>
                <div className='hmt-picture-grid hmt-slot-grid' data-cols={level.columns} data-testid='hmt-frame'>
                  {level.packets.map((piece) => {
                    const filledNum = placed[piece.num];
                    return (
                      <div
                        key={piece.num}
                        className='hmt-slot'
                        data-slot={piece.num}
                        data-filled={filledNum !== undefined}
                        data-tint={filledNum !== undefined ? piece.tintIndex : undefined}
                        data-highlight={lit === `slot:${String(piece.num)}`}
                        {...carry.target(String(piece.num))}
                      >
                        {filledNum !== undefined ? (
                          <>
                            <span className='hmt-packet-num'>{packetTag(piece.num, totalPackets)}</span>
                            <Emoji id={piece.emoji} decorative className='hmt-tile-emoji' />
                          </>
                        ) : (
                          <span className='hmt-slot-num'>{piece.num}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
