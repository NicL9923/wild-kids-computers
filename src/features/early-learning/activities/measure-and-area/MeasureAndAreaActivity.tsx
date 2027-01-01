import { useEffect, useState, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import '../../choice/choice.css';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { Blank } from '../../math/Blank.tsx';
import '../../math/math.css';
import { formatInteger, integerItems, sayInteger } from '../../math/sayNumber.ts';
import { strings as math } from '../../math/strings.ts';
import type { AreaSurface, LengthObject, MeasureLevel } from './level.ts';
import './measureAndArea.css';
import { strings } from './strings.ts';

function instructionFor(level: MeasureLevel): SpokenHandle {
  if (level.mode === 'units') return strings.unitsInstruction;
  if (level.mode === 'ruler') return level.start === 0 ? strings.rulerInstruction : strings.rulerOffsetInstruction;
  if (level.mode === 'cover-area') return strings.coverAreaInstruction;
  if (level.mode === 'compute-area') return strings.computeAreaInstruction;
  return strings.missingSideInstruction;
}

function whyForWrong(level: MeasureLevel, choice: number): SpokenHandle | undefined {
  if (level.mode === 'ruler' && level.start > 0 && choice === level.end) return strings.whyOffsetRuler;
  if (level.mode === 'cover-area' || level.mode === 'compute-area') {
    if (choice === level.width + level.height) return strings.whyAddedSides;
    if (choice === 2 * (level.width + level.height)) return strings.whyPerimeterTrap;
  }
  return undefined;
}

function explainFor(level: MeasureLevel): readonly (readonly SpokenHandle[])[] {
  if (level.mode === 'units') return [[...sayInteger(level.length), strings.unitsWord]];
  if (level.mode === 'ruler') {
    return level.start === 0
      ? [[...sayInteger(level.answer), strings.unitsWord]]
      : [[...sayInteger(level.end), math.minus, ...sayInteger(level.start), math.equals, ...sayInteger(level.answer)]];
  }
  if (level.mode === 'missing-side') {
    return [
      [
        ...sayInteger(level.knownSide),
        math.times,
        ...sayInteger(level.missingSide),
        math.equals,
        ...sayInteger(level.area),
      ],
    ];
  }
  return [
    [
      ...sayInteger(level.height),
      math.times,
      ...sayInteger(level.width),
      math.equals,
      ...sayInteger(level.answer),
      strings.squareUnitsWord,
    ],
  ];
}

function surfaceLabel(surface: AreaSurface): string {
  if (surface === 'garden-bed') return t(strings.gardenBedLabel);
  if (surface === 'quilt') return t(strings.quiltLabel);
  return t(strings.courtyardLabel);
}

/**
 * Original quiet SVG of a real object spanning strictly from `x` to `x + width` (centered vertically
 * around `y + height / 2`), so both endpoints align accurately with unit blocks and ruler marks.
 */
function MeasuredObjectArt({
  object,
  x,
  y,
  width,
  height,
}: {
  object: LengthObject;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  const cy = y + height / 2;

  if (object === 'caterpillar') {
    const r = Math.min(height * 0.42, width * 0.16);
    const count = Math.max(4, Math.min(10, Math.round(width / (r * 1.45))));
    const firstCx = x + r;
    const lastCx = x + width - r;
    const step = count > 1 ? (lastCx - firstCx) / (count - 1) : 0;
    return (
      <g className='ma-obj ma-obj-caterpillar'>
        {/* Little feet tucked underneath */}
        {Array.from({ length: count - 1 }, (_, i) => {
          const sx = firstCx + i * step;
          return (
            <line key={`f-${String(i)}`} x1={sx} y1={cy + r * 0.8} x2={sx} y2={cy + r * 1.15} className='ma-cat-foot' />
          );
        })}
        {/* Body segments from tail to head; nose aligns exactly with x + width */}
        {Array.from({ length: count }, (_, i) => {
          const cx = firstCx + i * step;
          const isHead = i === count - 1;
          const segY = isHead ? cy - 2 : cy + (i % 2 === 0 ? 2 : -2);
          return (
            <circle
              key={`s-${String(i)}`}
              cx={cx}
              cy={segY}
              r={isHead ? r : r * 0.92}
              className={isHead ? 'ma-cat-head' : i % 2 === 0 ? 'ma-cat-seg-a' : 'ma-cat-seg-b'}
            />
          );
        })}
        {/* Antennae curving slightly back over the head so they stay inside [x, x + width] */}
        <path
          d={`M ${String(lastCx - r * 0.2)} ${String(cy - r * 0.9)} Q ${String(lastCx - r * 0.6)} ${String(cy - r * 1.55)} ${String(lastCx - r * 0.9)} ${String(cy - r * 1.35)}`}
          className='ma-cat-antenna'
        />
        <path
          d={`M ${String(lastCx + r * 0.15)} ${String(cy - r * 0.9)} Q ${String(lastCx - r * 0.1)} ${String(cy - r * 1.55)} ${String(lastCx - r * 0.4)} ${String(cy - r * 1.4)}`}
          className='ma-cat-antenna'
        />
        {/* Friendly eye and quiet smile */}
        <circle cx={lastCx + r * 0.28} cy={cy - r * 0.2} r={Math.max(2.5, r * 0.14)} className='ma-cat-eye' />
        <path
          d={`M ${String(lastCx + r * 0.12)} ${String(cy + r * 0.2)} Q ${String(lastCx + r * 0.35)} ${String(cy + r * 0.42)} ${String(lastCx + r * 0.56)} ${String(cy + r * 0.18)}`}
          className='ma-cat-smile'
        />
      </g>
    );
  }

  if (object === 'ribbon') {
    const h = height * 0.62;
    const top = cy - h / 2;
    return (
      <g className='ma-obj ma-obj-ribbon'>
        <rect x={x} y={top} width={width} height={h} rx={5} className='ma-ribbon-body' />
        <line x1={x + 6} y1={top + 8} x2={x + width - 6} y2={top + 8} className='ma-ribbon-stitch' />
        <line x1={x + 6} y1={top + h - 8} x2={x + width - 6} y2={top + h - 8} className='ma-ribbon-stitch' />
        <line x1={x + width * 0.18} y1={top} x2={x + width * 0.18} y2={top + h} className='ma-ribbon-stripe' />
        <line x1={x + width * 0.82} y1={top} x2={x + width * 0.82} y2={top + h} className='ma-ribbon-stripe' />
      </g>
    );
  }

  if (object === 'pencil') {
    const h = height * 0.56;
    const top = cy - h / 2;
    const eraserW = Math.min(26, width * 0.12);
    const ferruleW = Math.min(16, width * 0.08);
    const tipW = Math.min(40, width * 0.2);
    const bodyX = x + eraserW + ferruleW;
    const bodyW = Math.max(12, width - eraserW - ferruleW - tipW);
    const tipStart = bodyX + bodyW;
    const leadX = tipStart + tipW * 0.68;
    const leadHalfH = (h / 2) * 0.32;
    return (
      <g className='ma-obj ma-obj-pencil'>
        {/* Pink eraser flush with x */}
        <rect x={x} y={top} width={eraserW + 4} height={h} rx={6} className='ma-pencil-eraser' />
        {/* Metal ferrule */}
        <rect x={x + eraserW} y={top} width={ferruleW} height={h} className='ma-pencil-ferrule' />
        {/* Yellow hexagonal shaft */}
        <rect x={bodyX} y={top} width={bodyW} height={h} className='ma-pencil-body' />
        <line x1={bodyX} y1={top + h * 0.34} x2={tipStart} y2={top + h * 0.34} className='ma-pencil-ridge' />
        <line x1={bodyX} y1={top + h * 0.66} x2={tipStart} y2={top + h * 0.66} className='ma-pencil-ridge' />
        {/* Sharpened wooden cone ending at exact x + width */}
        <polygon
          points={`${String(tipStart)},${String(top)} ${String(x + width)},${String(cy)} ${String(tipStart)},${String(top + h)}`}
          className='ma-pencil-wood'
        />
        <polygon
          points={`${String(leadX)},${String(cy - leadHalfH)} ${String(x + width)},${String(cy)} ${String(leadX)},${String(cy + leadHalfH)}`}
          className='ma-pencil-lead'
        />
      </g>
    );
  }

  // Wax crayon with paper wrapper bands, flat ends aligned strictly to [x, x + width]
  const h = height * 0.58;
  const top = cy - h / 2;
  const tipW = Math.min(24, width * 0.14);
  const bodyW = Math.max(20, width - tipW);
  const wrapX = x + bodyW * 0.16;
  const wrapW = bodyW * 0.68;
  return (
    <g className='ma-obj ma-obj-crayon'>
      <rect x={x} y={top} width={bodyW} height={h} rx={6} className='ma-crayon-wax' />
      <polygon
        points={`${String(x + bodyW - 2)},${String(top + 3)} ${String(x + width)},${String(top + h * 0.28)} ${String(x + width)},${String(top + h * 0.72)} ${String(x + bodyW - 2)},${String(top + h - 3)}`}
        className='ma-crayon-wax'
      />
      <rect x={wrapX} y={top} width={wrapW} height={h} className='ma-crayon-wrap' />
      <rect x={wrapX + 10} y={top} width={8} height={h} className='ma-crayon-stripe' />
      <rect x={wrapX + wrapW - 18} y={top} width={8} height={h} className='ma-crayon-stripe' />
    </g>
  );
}

/**
 * Measure and area: laying unit blocks end-to-end beneath real objects, reading a ruler (from 0
 * and away from 0), covering garden beds/quilts/courtyards with unit squares, and computing area
 * or missing side length.
 */
export default function MeasureAndAreaActivity({ level, kit }: ActivityProps<MeasureLevel>) {
  const [placedUnits, setPlacedUnits] = useState(0);
  const [coveredCount, setCoveredCount] = useState(0);

  const round = useChoiceRound<number>(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [
      ...sayInteger(level.answer),
      level.mode === 'cover-area' || level.mode === 'compute-area' ? strings.squareUnitsWord : strings.unitsWord,
      feedback.thatsIt,
    ],
    whyOnWrong: (choice) => whyForWrong(level, choice),
    explain: explainFor(level),
  });

  useEffect(() => {
    kit.setInstruction(instructionFor(level));
  }, [kit, level]);

  function addUnit(): void {
    if (level.mode !== 'units' || round.answered || placedUnits >= level.maxSlots) return;
    const next = placedUnits + 1;
    setPlacedUnits(next);
    kit.play('put-down');
    void kit.speak(numberHandle(next));
  }

  function removeUnit(): void {
    if (level.mode !== 'units' || round.answered || placedUnits <= 0) return;
    setPlacedUnits(placedUnits - 1);
    kit.play('tap');
  }

  function coverNextSquare(): void {
    if (level.mode !== 'cover-area' || round.answered) return;
    const total = level.width * level.height;
    const next = coveredCount >= total ? 0 : coveredCount + 1;
    setCoveredCount(next);
    kit.play('tap');
    if (next > 0) void kit.speak(numberHandle(next));
  }

  return (
    <div className='math-stage ma-stage' data-mode={level.mode}>
      <div className='math-board ma-board'>
        {level.mode === 'units' && (
          <div className='ma-units-scene' style={{ '--ma-slots': level.maxSlots } as CSSProperties}>
            <div className='ma-object-track'>
              <svg viewBox='0 0 900 112' className='ma-object-svg' aria-hidden='true' focusable='false'>
                <MeasuredObjectArt
                  object={level.object}
                  x={0}
                  y={10}
                  width={(level.length / level.maxSlots) * 900}
                  height={92}
                />
              </svg>
            </div>
            <ul className='ma-unit-row' aria-label={t(strings.unitsPlaced)}>
              {Array.from({ length: level.maxSlots }, (_, index) => {
                const shown = round.answered || round.hinted ? index < level.length : index < placedUnits;
                return (
                  <li key={index} className='ma-unit-slot' data-filled={shown}>
                    {shown ? formatInteger(index + 1) : ''}
                  </li>
                );
              })}
            </ul>
            {!round.answered && (
              <div className='ma-unit-controls'>
                <button
                  type='button'
                  className='ma-unit-btn'
                  data-action='add-unit'
                  disabled={placedUnits >= level.maxSlots}
                  onClick={addUnit}
                >
                  {t(strings.addUnit)}
                </button>
                {placedUnits > 0 && (
                  <button
                    type='button'
                    className='ma-unit-btn ma-remove-btn'
                    data-action='remove-unit'
                    onClick={removeUnit}
                  >
                    {t(strings.removeUnit)}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {level.mode === 'ruler' && (
          <div className='ma-ruler-scene'>
            <svg viewBox='0 0 840 264' className='ma-ruler-svg' aria-hidden='true' focusable='false'>
              <MeasuredObjectArt
                object={level.object}
                x={48 + (level.start / level.rulerMax) * 744}
                y={16}
                width={((level.end - level.start) / level.rulerMax) * 744}
                height={88}
              />
              {/* Start and end alignment guides */}
              <line
                x1={48 + (level.start / level.rulerMax) * 744}
                y1={100}
                x2={48 + (level.start / level.rulerMax) * 744}
                y2={132}
                className='ma-guide'
              />
              <line
                x1={48 + (level.end / level.rulerMax) * 744}
                y1={100}
                x2={48 + (level.end / level.rulerMax) * 744}
                y2={132}
                className='ma-guide'
              />
              {/* Wooden ruler body */}
              <rect x='24' y='132' width='792' height='114' rx='14' className='ma-ruler-body' />
              {Array.from({ length: level.rulerMax }, (_, halfIdx) => {
                const x = 48 + ((halfIdx + 0.5) / level.rulerMax) * 744;
                return <line key={`h-${String(halfIdx)}`} x1={x} y1={132} x2={x} y2={154} className='ma-tick-half' />;
              })}
              {Array.from({ length: level.rulerMax + 1 }, (_, tick) => {
                const x = 48 + (tick / level.rulerMax) * 744;
                const lit = (round.hinted || round.answered) && tick >= level.start && tick <= level.end;
                return (
                  <g key={tick}>
                    <line x1={x} y1={132} x2={x} y2={176} className={lit ? 'ma-tick ma-tick-lit' : 'ma-tick'} />
                    <text x={x} y={222} textAnchor='middle' className='ma-tick-num'>
                      {tick}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {(level.mode === 'cover-area' || level.mode === 'compute-area') && (
          <div className='ma-area-scene' data-surface={level.surface}>
            <span className='ma-dim-top'>{formatInteger(level.width)}</span>
            <span className='ma-dim-left'>{formatInteger(level.height)}</span>
            <div className='ma-surface-frame' data-surface={level.surface}>
              {level.mode === 'cover-area' ? (
                <button
                  type='button'
                  className='ma-rect ma-rect-btn'
                  data-surface={level.surface}
                  data-gridded='true'
                  aria-label={surfaceLabel(level.surface)}
                  disabled={round.answered}
                  style={{ '--ma-cols': level.width, '--ma-rows': level.height } as CSSProperties}
                  onClick={coverNextSquare}
                >
                  {Array.from({ length: level.width * level.height }, (_, index) => {
                    const covered = index < coveredCount || round.answered || round.hinted;
                    return <span key={index} className='ma-cell-tile' data-covered={covered} />;
                  })}
                </button>
              ) : (
                <div
                  className='ma-rect'
                  data-surface={level.surface}
                  data-gridded={round.hinted || round.answered}
                  aria-label={surfaceLabel(level.surface)}
                  style={{ '--ma-cols': level.width, '--ma-rows': level.height } as CSSProperties}
                >
                  {round.hinted || round.answered ? (
                    Array.from({ length: level.width * level.height }, (_, index) => (
                      <span key={index} className='ma-cell-static' />
                    ))
                  ) : (
                    <span className='ma-surface-tag'>{surfaceLabel(level.surface)}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {level.mode === 'missing-side' && (
          <div className='ma-area-scene ma-missing-scene' data-surface={level.surface}>
            <span className='ma-dim-top'>
              <Blank value={level.missingSide} filled={round.answered} />
            </span>
            <span className='ma-dim-left'>{formatInteger(level.knownSide)}</span>
            <div className='ma-surface-frame' data-surface={level.surface} aria-label={surfaceLabel(level.surface)}>
              <div
                className='ma-rect ma-rect-missing'
                data-surface={level.surface}
                style={{ '--ma-cols': level.missingSide, '--ma-rows': level.knownSide } as CSSProperties}
              >
                <span className='ma-area-badge'>
                  <span>{t(strings.areaLabel)}</span>
                  <span>{formatInteger(level.area)}</span>
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <ChoiceRow
        kind='number'
        label={t(math.numbers)}
        items={integerItems(level.choices, (choice) => whyForWrong(level, choice))}
        round={round}
        kit={kit}
      />
    </div>
  );
}
