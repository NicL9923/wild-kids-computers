import { useEffect, useRef, useState } from 'react';
import { useCarry } from '../../../../activityShell/carry/useCarry.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, feedback } from '../../../../core/strings/shared/index.ts';
import { isTalkative } from '../harness/talkative.ts';
import { arrivalOrder, type MessageTravelLevel, type PacketPiece, type RouteId, type RouteSpec } from './level.ts';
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
  readonly hops: number;
  readonly order: number;
}

function packetTag(num: number, total: number): string {
  return `#${String(num)}/${String(total)}`;
}

/**
 * How a message travels: splits a picture into numbered packets, sends them over open network
 * routes (routing around blocked or full links), asks the sender to resend a dropped packet, and
 * rebuilds the scrambled arriving packets into the picture frame using useCarry.
 */
export default function HowAMessageTravelsActivity({ level, band, kit }: ActivityProps<MessageTravelLevel>) {
  const [phase, setPhase] = useState<Phase>('split');
  const [sent, setSent] = useState<readonly SentRecord[]>([]);
  const [inboxOrder, setInboxOrder] = useState<readonly number[]>([]);
  const [placed, setPlaced] = useState<Readonly<Record<number, number>>>({});
  const [lit, setLit] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const tries = useRef(0);

  const talkative = isTalkative(band);
  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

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
        kit.setInstruction(strings.rebuildInstruction);
        break;
    }
  }, [phase, kit]);

  const totalPackets = level.packets.length;
  const nextPacket: PacketPiece | undefined = level.packets[sent.length];
  const openRoutes = level.routes.filter((r) => !r.blocked);
  const routeUsage = (id: RouteId) => sent.filter((s) => s.routeId === id).length;

  function splitPicture(button: HTMLElement): void {
    if (phase !== 'split') return;
    kit.feedback.correct({ at: button });
    setPhase('send');
  }

  function sendOnRoute(route: RouteSpec, button: HTMLElement): void {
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

    if (nextSent.length === totalPackets) {
      const dropped = level.dropPacketNum;
      const delivered = dropped === null ? nextSent : nextSent.filter((s) => s.num !== dropped);
      const order = arrivalOrder(delivered);
      setInboxOrder(order);
      if (dropped !== null) {
        setPhase('resend');
      } else {
        setPhase('rebuild');
      }
    }
  }

  function resendMissing(button: HTMLElement): void {
    if (phase !== 'resend' || level.dropPacketNum === null) return;
    kit.feedback.correct({ at: button });
    setInboxOrder((current) => [...current, level.dropPacketNum ?? 1]);
    setPhase('rebuild');
  }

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
        kit.feedback.correct({ say: strings.rebuiltSuccess });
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

  return (
    <div className='sl-stage hmt-stage' data-phase={phase} data-resting={done}>
      <section className='sl-window hmt-window' aria-label={t(strings.windowTitle)}>
        <div className='sl-title-bar hmt-title-bar'>
          <Emoji id='map' decorative className='hmt-mini-icon' />
          <span>{t(strings.windowTitle)}</span>
        </div>

        <div className='sl-body hmt-body'>
          {phase === 'split' && (
            <div className='hmt-split-view'>
              <div className='hmt-pane-label'>{t(strings.senderLabel)}</div>
              <div className='hmt-picture-grid' data-cols={level.columns} data-testid='hmt-whole-picture'>
                {level.packets.map((piece) => (
                  <div key={piece.num} className='hmt-tile' data-tint={piece.tintIndex}>
                    <Emoji id={piece.emoji} decorative className='hmt-tile-emoji' />
                  </div>
                ))}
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
            <div className='hmt-network-view'>
              <div className='hmt-node-col'>
                <div className='hmt-pane-label'>{t(strings.nextPacketLabel)}</div>
                {nextPacket !== undefined && (
                  <div
                    className='hmt-packet-card hmt-packet-active'
                    data-tint={nextPacket.tintIndex}
                    data-sending={nextPacket.num}
                  >
                    <span className='hmt-packet-num'>{packetTag(nextPacket.num, totalPackets)}</span>
                    <Emoji id={nextPacket.emoji} decorative className='hmt-tile-emoji' />
                  </div>
                )}
                <div className='hmt-queue-dots' aria-hidden='true'>
                  {level.packets.map((p) => (
                    <span key={p.num} className='hmt-queue-dot' data-sent={sent.some((s) => s.num === p.num)} />
                  ))}
                </div>
              </div>

              <div className='hmt-routes-col' aria-label={t(strings.routesLabel)}>
                <div className='hmt-pane-label'>{t(strings.routesLabel)}</div>
                {level.routes.map((route) => {
                  const used = routeUsage(route.id);
                  const isFull = route.capacity !== null && used >= route.capacity;
                  return (
                    <button
                      key={route.id}
                      type='button'
                      className='hmt-route-btn'
                      data-route={route.id}
                      data-blocked={route.blocked}
                      data-full={isFull}
                      data-highlight={lit === `route:${route.id}`}
                      {...sayName(ROUTE_LABELS[route.id])}
                      onClick={(event) => sendOnRoute(route, event.currentTarget)}
                    >
                      <span className='hmt-route-name'>{t(ROUTE_LABELS[route.id])}</span>
                      <span className='hmt-route-status' data-blocked={route.blocked || isFull}>
                        {route.blocked ? t(strings.blockedTag) : isFull ? t(strings.fullTag) : t(strings.openTag)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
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
