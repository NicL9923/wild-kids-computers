import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { useDeviceInstruction } from '../../shared/instruction.ts';
import { useStillHint } from '../../shared/stillHint.ts';
import { BLOOM_PAUSE_MS, type HoldLevel } from './level.ts';
import { strings } from './strings.ts';
import './pressAndHold.css';

const MAX_FRAME_MS = 100;
const RING_RADIUS = 58;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const PETAL_COLOR: Readonly<Record<HoldLevel['palette'], string>> = {
  pink: '#e888b0',
  yellow: '#f5c542',
  blue: '#6fb6dc',
  orange: '#f29b4b',
};

/**
 * Hold down the watering can (mouse button, finger, or Space/Enter) and the flower grows while
 * pressed. Letting go early keeps all growth so nothing is lost. When full, the flower blooms open.
 */
export default function PressAndHoldActivity({ level, band, kit }: ActivityProps<HoldLevel>) {
  const [growth, setGrowth] = useState(0);
  const [holding, setHolding] = useState(false);
  const [bloomed, setBloomed] = useState(false);
  const [earlyReleases, setEarlyReleases] = useState(0);
  const canRef = useRef<HTMLButtonElement>(null);
  const flowerRef = useRef<SVGGElement>(null);
  const live = useRef({
    growth: 0,
    holding: false,
    bloomed: false,
    pointerId: null as number | null,
    heldKey: null as ' ' | 'Enter' | null,
  });
  const touch = useDeviceInstruction(kit, {
    mouse: [strings.instruction],
    touch: [strings.touchInstruction],
  });
  const still = useStillHint(kit, band, [touch ? strings.touchInstruction : strings.instruction]);

  useEffect(() => {
    let last: number | null = null;
    let cancel = kit.scope.requestFrame(function frame(time) {
      const step = last === null ? 0 : Math.min(Math.max(0, time - last), MAX_FRAME_MS);
      last = time;
      if (live.current.holding && !live.current.bloomed && step > 0) {
        const next = Math.min(1, live.current.growth + step / level.holdMs);
        live.current = { ...live.current, growth: next };
        setGrowth(next);
        if (next >= 1) {
          live.current = { ...live.current, holding: false, bloomed: true, pointerId: null, heldKey: null };
          setHolding(false);
          setBloomed(true);
          kit.play('bloom');
          kit.feedback.correct({ at: canRef.current ?? undefined });
          kit.scope.setTimeout(() => kit.roundComplete(), BLOOM_PAUSE_MS);
        }
      }
      cancel = kit.scope.requestFrame(frame);
    });
    return () => cancel();
  }, [kit, level.holdMs]);

  function startHold(pointerId: number | null, heldKey: ' ' | 'Enter' | null): void {
    if (live.current.bloomed) return;
    live.current = { ...live.current, holding: true, pointerId, heldKey };
    setHolding(true);
    kit.play('tap');
  }

  function stopHold(): void {
    if (!live.current.holding) return;
    live.current = { ...live.current, holding: false, pointerId: null, heldKey: null };
    setHolding(false);
    if (!live.current.bloomed && live.current.growth < 1) {
      setEarlyReleases((count) => {
        const next = count + 1;
        if (next === 1) kit.hint(strings.keepHolding);
        return next;
      });
    }
  }

  const onWindowPointerEnd = useEffectEvent((event: globalThis.PointerEvent) => {
    if (live.current.pointerId === event.pointerId) stopHold();
  });
  const onWindowKeyUp = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (live.current.heldKey !== null && event.key === live.current.heldKey) stopHold();
  });
  const onWindowBlur = useEffectEvent(() => stopHold());
  const onVisibilityChange = useEffectEvent(() => {
    if (document.hidden) stopHold();
  });

  useEffect(() => {
    const offUp = kit.scope.listen(window, 'pointerup', onWindowPointerEnd);
    const offCancel = kit.scope.listen(window, 'pointercancel', onWindowPointerEnd);
    const offKeyUp = kit.scope.listen(window, 'keyup', onWindowKeyUp);
    const offBlur = kit.scope.listen(window, 'blur', onWindowBlur);
    const offVisibility = kit.scope.listen(document, 'visibilitychange', onVisibilityChange);
    return () => {
      offUp();
      offCancel();
      offKeyUp();
      offBlur();
      offVisibility();
    };
  }, [kit.scope]);

  function onPointerDown(event: PointerEvent<HTMLButtonElement>): void {
    event.preventDefault();
    startHold(event.pointerId, null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.repeat || (event.key !== ' ' && event.key !== 'Enter')) return;
    event.preventDefault();
    startHold(null, event.key);
  }

  function onKeyUp(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    stopHold();
  }

  function onCanBlur(): void {
    if (live.current.heldKey !== null) stopHold();
  }

  const stemHeight = 28 + growth * 155;
  const flowerY = 340 - stemHeight;
  const leafScale = Math.min(1, growth * 1.6);
  const petalScale = bloomed ? 1.15 : 0.28 + Math.max(0, growth - 0.15) * 0.95;
  const petalColor = PETAL_COLOR[level.palette];
  const progressDash = RING_LENGTH * (1 - growth);

  return (
    <div
      className='hold-stage'
      data-holding={holding}
      data-bloomed={bloomed}
      data-growth={Math.round(growth * 100)}
      data-releases={earlyReleases}
    >
      <div className='hold-scene'>
        <svg className='hold-meadow' viewBox='0 0 800 420' aria-hidden='true'>
          <defs>
            <linearGradient id='hold-sky' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0' stopColor='#cfeaf9' />
              <stop offset='1' stopColor='#f2f9ea' />
            </linearGradient>
            <clipPath id='hold-clip'>
              <rect x='3' y='3' width='794' height='414' rx='24' />
            </clipPath>
          </defs>
          <g clipPath='url(#hold-clip)'>
            <rect x='3' y='3' width='794' height='414' rx='24' fill='url(#hold-sky)' />
            <path d='M0 328 Q200 296 400 326 T800 318 V420 H0 Z' fill='#9ed17f' />
            <path d='M0 356 Q220 330 460 354 T800 344 V420 H0 Z' fill='#7cbb5e' />
            {/* Soil patch */}
            <ellipse cx='480' cy='352' rx='82' ry='22' fill='#8a6244' stroke='#2d3b45' strokeWidth='4' />
            {/* Growing stem */}
            <path
              d={`M480 346 Q${String(480 + (holding ? -6 : 0))} ${String(346 - stemHeight / 2)} 480 ${String(flowerY)}`}
              fill='none'
              stroke='#3f7a2c'
              strokeWidth='14'
              strokeLinecap='round'
            />
            {/* Left leaf */}
            <g transform={`translate(476 ${String(340 - stemHeight * 0.42)}) scale(${String(leafScale)})`}>
              <path
                d='M0 0 C-36 -8 -58 -32 -60 -54 C-32 -52 -8 -30 0 0 Z'
                fill='#5d9a3c'
                stroke='#2d3b45'
                strokeWidth='4'
                strokeLinejoin='round'
              />
            </g>
            {/* Right leaf */}
            <g transform={`translate(484 ${String(340 - stemHeight * 0.56)}) scale(${String(leafScale)})`}>
              <path
                d='M0 0 C36 -8 58 -32 60 -54 C32 -52 8 -30 0 0 Z'
                fill='#5d9a3c'
                stroke='#2d3b45'
                strokeWidth='4'
                strokeLinejoin='round'
              />
            </g>
            {/* Flower head */}
            <g ref={flowerRef} transform={`translate(480 ${String(flowerY)}) scale(${String(petalScale)})`}>
              {[0, 60, 120, 180, 240, 300].map((angle) => (
                <ellipse
                  key={angle}
                  cx='0'
                  cy='-34'
                  rx='18'
                  ry='28'
                  fill={petalColor}
                  stroke='#2d3b45'
                  strokeWidth='4'
                  transform={`rotate(${String(angle)})`}
                />
              ))}
              <circle cx='0' cy='0' r='22' fill='#f5c542' stroke='#2d3b45' strokeWidth='4' />
              <circle cx='-7' cy='-4' r='3' fill='#2d3b45' />
              <circle cx='7' cy='-4' r='3' fill='#2d3b45' />
              <path d='M-7 6 Q0 13 7 6' fill='none' stroke='#2d3b45' strokeWidth='3.5' strokeLinecap='round' />
            </g>
            {/* Pouring water drops when holding */}
            {holding && !bloomed && (
              <g className='hold-drops'>
                <path d='M360 156c-6 10 -6 18 0 18s6 -8 0 -18z' fill='#6fb6dc' stroke='#2d3b45' strokeWidth='3' />
                <path d='M390 188c-6 10 -6 18 0 18s6 -8 0 -18z' fill='#6fb6dc' stroke='#2d3b45' strokeWidth='3' />
                <path d='M420 222c-6 10 -6 18 0 18s6 -8 0 -18z' fill='#6fb6dc' stroke='#2d3b45' strokeWidth='3' />
                <path d='M446 260c-6 10 -6 18 0 18s6 -8 0 -18z' fill='#6fb6dc' stroke='#2d3b45' strokeWidth='3' />
              </g>
            )}
          </g>
          <rect x='3' y='3' width='794' height='414' rx='24' fill='none' stroke='#2d3b45' strokeWidth='5' />
        </svg>

        <button
          ref={canRef}
          type='button'
          className='hold-can'
          data-holding={holding}
          data-still-hint={still && !bloomed}
          aria-label={t(strings.wateringCan)}
          disabled={bloomed}
          onPointerDown={onPointerDown}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          onBlur={onCanBlur}
        >
          <svg className='hold-ring' viewBox='0 0 140 140' aria-hidden='true'>
            <circle cx='70' cy='70' r={RING_RADIUS} className='hold-ring-track' />
            <circle
              cx='70'
              cy='70'
              r={RING_RADIUS}
              className='hold-ring-fill'
              strokeDasharray={RING_LENGTH}
              strokeDashoffset={progressDash}
            />
          </svg>
          <svg className='hold-can-art' viewBox='0 0 120 120' aria-hidden='true'>
            <g className='hold-can-group'>
              <path d='M28 46h46l8 42H20z' fill='#6fb6dc' stroke='#2d3b45' strokeWidth='5' strokeLinejoin='round' />
              <path
                d='M74 58l28 -16v18l-26 16'
                fill='#6fb6dc'
                stroke='#2d3b45'
                strokeWidth='4.5'
                strokeLinejoin='round'
              />
              <ellipse cx='102' cy='51' rx='5' ry='11' fill='#9ed6f2' stroke='#2d3b45' strokeWidth='3.5' />
              <path d='M28 52c-16 0 -16 26 0 26' fill='none' stroke='#2d3b45' strokeWidth='6' strokeLinecap='round' />
              <ellipse cx='51' cy='46' rx='23' ry='6' fill='#4e95bf' stroke='#2d3b45' strokeWidth='4' />
            </g>
          </svg>
        </button>
      </div>
    </div>
  );
}
