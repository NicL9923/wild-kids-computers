import { useEffect, useRef, useState } from 'react';
import { useActivityKeys } from '../../../../activityShell/activityKeys.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import type { OsFamily } from '../../../../core/platform/bridge.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { emojiNames } from '../../../../core/strings/shared/index.ts';
import { usePlatformOs } from '../../../toy-desktop/desktop/usePlatformOs.ts';
import { KeyboardPicture, type KeyMark } from '../../shared/KeyboardPicture.tsx';
import { KeyPlayArea } from '../../shared/KeyPlayArea.tsx';
import { PATH, START_X, type JumpLevel, type StopKind } from './level.ts';
import './spaceAndEnter.css';
import { strings } from './strings.ts';
import { advance, heightOf, isNear, press, startWalk, type WalkState } from './walk.ts';

/** The pause after the critter goes in at home, so the child sees it arrive. */
const HOME_PAUSE_MS = 1000;
/** Other keys pressed at one stop before the instruction is said again. */
const OTHER_KEYS_BEFORE_HELP = 2;
/** The ground line, in path units from the top. */
const GROUND_Y = 250;
const CRITTER_SIZE = 84;
const THING_SIZE = 64;
const GATE_SIZE = 80;
const HOME_SIZE = 150;

function sayAtFor(kind: StopKind, os: OsFamily): typeof strings.pressSpace {
  if (kind === 'jump') return strings.pressSpace;
  if (kind === 'gate') return os === 'mac' ? strings.pressEnterGateMac : strings.pressEnterGate;
  return os === 'mac' ? strings.pressEnterHomeMac : strings.pressEnterHome;
}

const KEY_FOR: Readonly<Record<StopKind, string>> = { jump: 'Space', gate: 'Enter', home: 'Enter' };

const SIZES: Readonly<Record<StopKind, number>> = { jump: THING_SIZE, gate: GATE_SIZE, home: HOME_SIZE };

const percentX = (x: number) => `${String((x / PATH.width) * 100)}%`;

/**
 * A critter walks along a path toward home. Space jumps it over logs and rocks; Enter opens
 * gates and the door of home. The right key lights up on the keyboard picture. The other key at a
 * stop gets a neutral nudge that says which key to use. Space anywhere else is a happy hop.
 * The path is the play area that keeps Space and Enter from the shell's buttons.
 *
 * Keys and frames can come faster than the screen draws, so the frame loop and the key handler
 * read and write the walk and the other-key count in one live record, never the values of the
 * last render.
 */
export default function SpaceAndEnterActivity({ level, kit }: ActivityProps<JumpLevel>) {
  const os = usePlatformOs();
  const [walk, setWalk] = useState<WalkState>(() => startWalk(START_X));
  const [hops, setHops] = useState(0);
  const [wrongHere, setWrongHere] = useState(0);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const critter = useRef<HTMLDivElement>(null);
  const announced = useRef<{ stop: number; handle: typeof strings.pressSpace } | null>(null);
  const macOpened = useRef(false);
  const missed = useRef(0);
  const wrongCount = useRef(0);
  const lastFrame = useRef<number | null>(null);
  // The other keys pressed at this stop show nothing, so they live only here.
  const live = useRef({ walk, otherKeys: 0 });
  const stop = level.stops[walk.stop];
  const near = isNear(walk, level);

  // One animation loop for the round, on the kit's clock, so leaving stops it.
  useEffect(() => {
    let cancel: (() => void) | null = null;
    const frame = (time: number) => {
      const before = lastFrame.current ?? time;
      lastFrame.current = time;
      const next = advance(live.current.walk, level, time - before, kit.reducedMotion);
      if (next !== live.current.walk) {
        live.current = { ...live.current, walk: next };
        setWalk(next);
      }
      cancel = kit.scope.requestFrame(frame);
    };
    cancel = kit.scope.requestFrame(frame);
    return () => cancel?.();
  }, [kit, level]);

  // On macOS, replace the shell's default Enter opening instruction with Return wording,
  // even when the critter starts inside the first stop's acceptance window.
  useEffect(() => {
    if (os !== 'mac' || macOpened.current || walk.stop !== 0) return;
    macOpened.current = true;
    kit.setInstruction(strings.instructionMac);
  }, [kit, os, walk.stop]);

  // Says what to do as the critter comes near each stop. The first stop's words are already in
  // the round's opening instruction, so they only become the replay.
  useEffect(() => {
    if (stop === undefined || !near) return;
    const handle = sayAtFor(stop.kind, os);
    if (announced.current?.stop === walk.stop && announced.current.handle === handle) return;
    announced.current = { stop: walk.stop, handle };
    kit.setInstruction(handle, { speak: walk.stop > 0 });
  }, [kit, near, os, stop, walk.stop]);

  // A critter that keeps walking and had to stop was a late press: it waits, and the difficulty
  // model hears about it, but nothing on screen says it was late.
  const waitingAt = walk.phase === 'waiting' ? walk.stop : null;
  useEffect(() => {
    if (waitingAt !== null && level.walk === 'keeps-walking') missed.current += 1;
  }, [waitingAt, level.walk]);

  const home = walk.phase === 'home';
  useEffect(() => {
    if (!home) return;
    kit.feedback.correct({ at: critter.current ?? undefined });
    kit.scope.setTimeout(() => kit.roundComplete({ mistakes: missed.current + wrongCount.current }), HOME_PAUSE_MS);
  }, [home, kit]);

  function light(code: string): void {
    setPressedKey(code);
    kit.scope.setTimeout(() => setPressedKey((current) => (current === code ? null : current)), 260);
  }

  useActivityKeys(kit, (event) => {
    const { walk: now, otherKeys: others } = live.current;
    const at = level.stops[now.stop];
    if (event.repeat || at === undefined) return;
    const key = event.key === ' ' ? 'space' : event.key === 'Enter' ? 'enter' : null;
    if (key === null) {
      if (event.key.length !== 1 || now.phase !== 'waiting') return;
      const count = others + 1;
      live.current = { ...live.current, otherKeys: count };
      if (count === OTHER_KEYS_BEFORE_HELP) kit.hint(sayAtFor(at.kind, os));
      return;
    }
    event.preventDefault();
    light(event.code);
    const { state, result } = press(now, level, key);
    if (result === 'go') {
      live.current = { walk: state, otherKeys: 0 };
      setWalk(state);
      setWrongHere(0);
      kit.play(at.kind === 'jump' ? 'whoosh' : 'open');
    } else if (result === 'hop') {
      setHops((count) => count + 1);
      kit.play('tap');
    } else if (result === 'wrong') {
      wrongCount.current += 1;
      setWrongHere((count) => count + 1);
      kit.feedback.wrong({
        at: critter.current ?? undefined,
        say: key === 'space' ? (os === 'mac' ? strings.enterIsBigMac : strings.enterIsBig) : strings.spaceIsLong,
      });
    }
  });

  const marks: Record<string, KeyMark> = {};
  const showKey = stop !== undefined && near && (level.walk === 'waits' || wrongHere > 0);
  if (showKey) marks[KEY_FOR[stop.kind]] = 'target';
  if (pressedKey !== null) marks[pressedKey] = 'pressed';

  return (
    <div className='jump-stage' data-phase={walk.phase} data-stop={walk.stop}>
      <KeyPlayArea className='jump-path-area' label={t(strings.path)}>
        <div className='jump-path'>
          <svg className='jump-ground' viewBox={`0 0 ${String(PATH.width)} ${String(PATH.height)}`} aria-hidden='true'>
            <rect className='jump-grass' x={0} y={GROUND_Y} width={PATH.width} height={PATH.height - GROUND_Y} />
            <path className='jump-trail' d={`M0 ${String(GROUND_Y + 22)} H${String(PATH.width)}`} />
          </svg>
          {level.stops.map((item, index) => {
            const passed = index < walk.stop || (index === walk.stop && (walk.phase === 'opening' || home));
            const style = { left: percentX(item.x), width: percentX(SIZES[item.kind]) };
            if (item.kind === 'jump') {
              return (
                <div key={item.id} className='jump-thing' data-stop-kind='jump' style={style}>
                  <Emoji id={item.thing ?? 'log'} />
                </div>
              );
            }
            if (item.kind === 'gate') {
              return (
                <div key={item.id} className='jump-gate' data-stop-kind='gate' data-open={passed} style={style}>
                  <Gate label={t(strings.gate)} />
                </div>
              );
            }
            return (
              <div key={item.id} className='jump-home' data-stop-kind='home' data-open={passed} style={style}>
                <Emoji id='house' decorative />
                <span className='wk-visually-hidden'>{t(strings.home)}</span>
              </div>
            );
          })}
          <div
            ref={critter}
            className='jump-critter'
            data-hop={hops % 2}
            data-home={home}
            style={{
              left: percentX(walk.x),
              width: percentX(CRITTER_SIZE),
              bottom: `${String(((PATH.height - GROUND_Y + heightOf(walk)) / PATH.height) * 100)}%`,
            }}
          >
            <Emoji id={level.critter} />
          </div>
        </div>
      </KeyPlayArea>
      <div className='jump-keyboard'>
        <KeyboardPicture label={t(emojiNames.keyboard)} marks={marks} />
      </div>
    </div>
  );
}

/**
 * A garden gate between two posts: pointed pickets on two rails, with a round latch. Open, the
 * gate swings back against the left post and leaves the way through.
 */
function Gate({ label }: { label: string }) {
  return (
    <>
      <svg className='jump-gate-art' viewBox='0 0 100 100' aria-hidden='true'>
        <path className='jump-post' d='M0 100 V12 L6 2 L12 12 V100 Z' />
        <path className='jump-post' d='M88 100 V12 L94 2 L100 12 V100 Z' />
        <g className='jump-gate-board'>
          <rect className='jump-gate-rail' x={12} y={34} width={76} height={9} rx={3} />
          <rect className='jump-gate-rail' x={12} y={72} width={76} height={9} rx={3} />
          {[18, 40, 62].map((x) => (
            <path
              key={x}
              className='jump-gate-picket'
              d={`M${String(x)} 96 V24 L${String(x + 10)} 14 L${String(x + 20)} 24 V96 Z`}
            />
          ))}
          <circle className='jump-gate-latch' cx={80} cy={56} r={5} />
        </g>
      </svg>
      <span className='wk-visually-hidden'>{label}</span>
    </>
  );
}
