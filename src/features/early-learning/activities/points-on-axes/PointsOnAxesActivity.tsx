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
 * Standard 0-based coordinate plane presented as a quiet map of the meadow, where points sit on
 * grid line intersections. Supports placing points, naming marked points, and reflecting points
 * across the x or y axis.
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

  // SVG coordinates: 48..432 inside a 480x480 viewBox so axis numbers fit and 5x5 touch targets stay 44 pt on phones with captions.
  const VIEW = 480;
  const PAD = 48;
  const INNER = 384;
  const posX = (x: number) => PAD + ((x - minCoord) / span) * INNER;
  const posY = (y: number) => PAD + ((maxCoord - y) / span) * INNER;
  const pctX = (x: number) => `${String((posX(x) / VIEW) * 100)}%`;
  const pctY = (y: number) => `${String((posY(y) / VIEW) * 100)}%`;

  return (
    <div className='math-stage pa-stage' data-mode={mode}>
      <div className='math-board pa-board'>
        <div className='pa-layout'>
          {mode === 'place' && (
            <button
              type='button'
              className='pa-badge'
              onClick={() => void kit.speakSequence([strings.placeInstruction, ...speakCoord(target)])}
            >
              <span className='pa-badge-title'>{t(strings.meadowMapLabel)}</span>
              <span className='pa-badge-coords'>{formatCoord(target)}</span>
            </button>
          )}

          <fieldset className='pa-plane' aria-label={t(strings.planeLabel)}>
            <svg
              viewBox={`0 0 ${String(VIEW)} ${String(VIEW)}`}
              className='pa-svg'
              aria-hidden='true'
              focusable='false'
            >
              {/* Quiet meadow map background: soft rolling pasture, gentle brook, tiny corner trees & flowers */}
              <g className='pa-meadow-art'>
                <rect x={PAD} y={PAD} width={INNER} height={INNER} rx='8' className='pa-meadow-fill' />
                <path
                  d='M 48 336 C 140 310, 210 374, 300 338 C 356 314, 400 284, 432 268 L 432 298 C 398 314, 354 344, 300 366 C 210 400, 140 340, 48 364 Z'
                  className='pa-meadow-brook'
                />
                <path d='M 48 112 Q 126 84 212 108 T 432 100 L 432 48 L 48 48 Z' className='pa-meadow-hill' />
                {/* Quiet pine trees tucked near top-right corner */}
                <polygon points='394,98 406,68 418,98' className='pa-meadow-tree' />
                <polygon points='372,106 382,80 392,106' className='pa-meadow-tree' />
                {/* Quiet meadow pond & wildflower dots near bottom-left */}
                <ellipse cx='104' cy='394' rx='26' ry='12' className='pa-meadow-pond' />
                <circle cx='90' cy='138' r='4' className='pa-meadow-bloom' />
                <circle cx='106' cy='150' r='3.5' className='pa-meadow-bloom' />
                <circle cx='366' cy='386' r='4' className='pa-meadow-bloom' />
                <circle cx='382' cy='398' r='3.5' className='pa-meadow-bloom' />
                {/* Small quiet compass pointer in the top-right margin */}
                <g className='pa-compass' transform='translate(456, 26)'>
                  <polygon points='0,-14 5,2 0,-2 -5,2' className='pa-compass-north' />
                  <polygon points='0,14 5,2 0,6 -5,2' className='pa-compass-south' />
                </g>
              </g>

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

              {/* Small axis direction arrowheads on the positive ends of the x and y axes */}
              <polygon
                points={`${String(PAD + INNER + 14)},${String(posY(0))} ${String(PAD + INNER + 2)},${String(posY(0) - 6)} ${String(PAD + INNER + 2)},${String(posY(0) + 6)}`}
                className='pa-axis-arrow'
              />
              <polygon
                points={`${String(posX(0))},${String(PAD - 14)} ${String(posX(0) - 6)},${String(PAD - 2)} ${String(posX(0) + 6)},${String(PAD - 2)}`}
                className='pa-axis-arrow'
              />

              {/* Axis numbers along the edges so they never collide with interior points */}
              {values.map((v) => (
                <g key={`lbl-${String(v)}`}>
                  <text x={posX(v)} y={PAD + INNER + 32} textAnchor='middle' className='pa-axis-label'>
                    {formatInteger(v)}
                  </text>
                  <text x={PAD - 14} y={posY(v) + 8} textAnchor='end' className='pa-axis-label'>
                    {formatInteger(v)}
                  </text>
                </g>
              ))}

              {/* Origin marker */}
              <circle cx={posX(0)} cy={posY(0)} r='5.5' className='pa-origin-dot' />

              {/* Marked meadow waypoint for `name` mode */}
              {mode === 'name' && (
                <g>
                  <circle cx={posX(target.x)} cy={posY(target.y)} r='17' className='pa-target-halo' />
                  <circle cx={posX(target.x)} cy={posY(target.y)} r='12' className='pa-target-dot' />
                </g>
              )}

              {/* Original point for `reflect` mode */}
              {mode === 'reflect' && reflect !== undefined && (
                <circle cx={posX(reflect.from.x)} cy={posY(reflect.from.y)} r='12' className='pa-source-dot' />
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
