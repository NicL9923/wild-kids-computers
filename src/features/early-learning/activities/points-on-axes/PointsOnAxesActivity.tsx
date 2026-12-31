import { useEffect } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import '../../choice/choice.css';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import '../../math/math.css';
import { formatInteger, sayInteger } from '../../math/sayNumber.ts';
import { coordKey, type AxesLevel, type Coord } from './level.ts';
import './pointsOnAxes.css';
import { strings } from './strings.ts';

function formatCoord(c: Coord): string {
  return `(${formatInteger(c.x)}, ${formatInteger(c.y)})`;
}

function speakCoord(c: Coord): SpokenHandle[] {
  return [...sayInteger(c.x), strings.commaWord, ...sayInteger(c.y)];
}

function whyForWrong(level: AxesLevel, picked: Coord): SpokenHandle | undefined {
  const { target } = level;
  if (level.mode === 'reflect' && level.reflect !== undefined) {
    return level.reflect.axis === 'x' ? strings.whyReflectX : strings.whyReflectY;
  }
  if (picked.x === target.y && picked.y === target.x && target.x !== target.y) return strings.whySwapped;
  if (Math.abs(picked.x) === Math.abs(target.x) && Math.abs(picked.y) === Math.abs(target.y)) return strings.whySign;
  return undefined;
}

/**
 * Standard 0-based coordinate plane where points sit on grid line intersections. Supports
 * placing points, naming marked points, and reflecting points across the x or y axis.
 */
export default function PointsOnAxesActivity({ level, kit }: ActivityProps<AxesLevel>) {
  const { mode, minCoord, maxCoord, target, choices, reflect } = level;
  const span = maxCoord - minCoord;
  const values = Array.from({ length: span + 1 }, (_, i) => minCoord + i);
  const answerKey = coordKey(target);
  const interactiveGrid = mode === 'place' || mode === 'reflect';

  const round = useChoiceRound<string>(kit, {
    choices: interactiveGrid ? (span + 1) * (span + 1) : choices.length,
    answer: answerKey,
    onRight: [...speakCoord(target), feedback.thatsIt],
    onWrong: (key) => {
      const [xs, ys] = key.split(',');
      return speakCoord({ x: Number(xs), y: Number(ys) });
    },
    whyOnWrong: (key) => {
      const [xs, ys] = key.split(',');
      return whyForWrong(level, { x: Number(xs), y: Number(ys) });
    },
    explain: [speakCoord(target)],
  });

  useEffect(() => {
    if (mode === 'place') kit.setInstruction([strings.placeInstruction, ...speakCoord(target)]);
    else if (mode === 'name') kit.setInstruction(strings.nameInstruction);
    else if (reflect !== undefined) {
      kit.setInstruction(reflect.axis === 'x' ? strings.reflectXInstruction : strings.reflectYInstruction);
    }
  }, [kit, mode, target, reflect]);

  // SVG coordinates: 40..360 inside a 400x400 viewBox so axis labels always have breathing room.
  const PAD = 48;
  const INNER = 304;
  const posX = (x: number) => PAD + ((x - minCoord) / span) * INNER;
  const posY = (y: number) => PAD + ((maxCoord - y) / span) * INNER;
  const pctX = (x: number) => `${String((posX(x) / 400) * 100)}%`;
  const pctY = (y: number) => `${String((posY(y) / 400) * 100)}%`;

  return (
    <div className='math-stage pa-stage' data-mode={mode}>
      <div className='math-board pa-board'>
        {mode === 'place' && (
          <button
            type='button'
            className='pa-badge'
            onClick={() => void kit.speakSequence([strings.placeInstruction, ...speakCoord(target)])}
          >
            {formatCoord(target)}
          </button>
        )}

        <fieldset className='pa-plane' aria-label={t(strings.planeLabel)}>
          <svg viewBox='0 0 400 400' className='pa-svg' aria-hidden='true' focusable='false'>
            {/* Grid lines */}
            {values.map((v) => (
              <g key={v}>
                <line
                  x1={posX(v)}
                  y1={PAD}
                  x2={posX(v)}
                  y2={PAD + INNER}
                  className={v === 0 ? 'pa-axis' : 'pa-gridline'}
                  data-mirror={reflect?.axis === 'y' && v === 0 ? 'true' : undefined}
                />
                <line
                  x1={PAD}
                  y1={posY(v)}
                  x2={PAD + INNER}
                  y2={posY(v)}
                  className={v === 0 ? 'pa-axis' : 'pa-gridline'}
                  data-mirror={reflect?.axis === 'x' && v === 0 ? 'true' : undefined}
                />
              </g>
            ))}

            {/* Axis numbers along the edges so they never collide with interior points */}
            {values.map((v) => (
              <g key={`lbl-${String(v)}`}>
                <text x={posX(v)} y={PAD + INNER + 28} textAnchor='middle' className='pa-axis-label'>
                  {formatInteger(v)}
                </text>
                <text x={PAD - 16} y={posY(v) + 6} textAnchor='end' className='pa-axis-label'>
                  {formatInteger(v)}
                </text>
              </g>
            ))}

            {/* Origin marker */}
            <circle cx={posX(0)} cy={posY(0)} r='4.5' className='pa-origin-dot' />

            {/* Marked point for `name` mode */}
            {mode === 'name' && <circle cx={posX(target.x)} cy={posY(target.y)} r='11' className='pa-target-dot' />}

            {/* Original point for `reflect` mode */}
            {mode === 'reflect' && reflect !== undefined && (
              <circle cx={posX(reflect.from.x)} cy={posY(reflect.from.y)} r='10' className='pa-source-dot' />
            )}
          </svg>

          {interactiveGrid &&
            values.flatMap((x) =>
              values.map((y) => {
                const key = coordKey({ x, y });
                const isTarget = key === answerKey;
                return (
                  <button
                    key={key}
                    type='button'
                    className='pa-point-btn'
                    style={{ left: pctX(x), top: pctY(y) }}
                    data-coord={key}
                    aria-label={formatCoord({ x, y })}
                    {...round.button(key)}
                  >
                    <span className='pa-point-pip' data-shown={isTarget && round.answered} />
                  </button>
                );
              }),
            )}
        </fieldset>
      </div>

      {mode === 'name' && (
        <ChoiceRow
          kind='word'
          label={t(strings.choicesLabel)}
          items={choices.map((c) => {
            const why = whyForWrong(level, c);
            return {
              key: coordKey(c),
              content: formatCoord(c),
              name: speakCoord(c).map(t).join(' '),
              say: speakCoord(c),
              ...(why === undefined ? {} : { why }),
            };
          })}
          round={round}
          kit={kit}
        />
      )}
    </div>
  );
}
