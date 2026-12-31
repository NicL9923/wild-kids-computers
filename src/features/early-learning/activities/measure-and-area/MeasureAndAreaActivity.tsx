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
import type { MeasureLevel } from './level.ts';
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

/**
 * Measure and area: laying unit blocks end-to-end with no gaps, reading a ruler (from 0 and away
 * from 0), covering rectangles with unit squares, and computing area or missing side length.
 */
export default function MeasureAndAreaActivity({ level, kit }: ActivityProps<MeasureLevel>) {
  const [placedUnits, setPlacedUnits] = useState(0);
  const [filledCells, setFilledCells] = useState<ReadonlySet<number>>(() => new Set());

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

  function toggleCell(index: number): void {
    if (round.answered) return;
    const next = new Set(filledCells);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    setFilledCells(next);
    kit.play('tap');
  }

  return (
    <div className='math-stage ma-stage' data-mode={level.mode}>
      <div className='math-board ma-board'>
        {level.mode === 'units' && (
          <div className='ma-units-scene' style={{ '--ma-slots': level.maxSlots } as CSSProperties}>
            <div className='ma-bar-track'>
              <div
                className='ma-bar'
                data-tone={level.tone}
                style={{ width: `${String((level.length / level.maxSlots) * 100)}%` }}
              />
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
            <svg viewBox='0 0 760 210' className='ma-ruler-svg' aria-hidden='true' focusable='false'>
              {/* Colored bar above the ruler */}
              <rect
                x={40 + (level.start / level.rulerMax) * 680}
                y={22}
                width={((level.end - level.start) / level.rulerMax) * 680}
                height={52}
                rx={10}
                className='ma-svg-bar'
                data-tone={level.tone}
              />
              {/* Start and end guide lines */}
              <line
                x1={40 + (level.start / level.rulerMax) * 680}
                y1={74}
                x2={40 + (level.start / level.rulerMax) * 680}
                y2={106}
                className='ma-guide'
              />
              <line
                x1={40 + (level.end / level.rulerMax) * 680}
                y1={74}
                x2={40 + (level.end / level.rulerMax) * 680}
                y2={106}
                className='ma-guide'
              />
              {/* Ruler body */}
              <rect x='24' y='106' width='712' height='82' rx='10' className='ma-ruler-body' />
              {Array.from({ length: level.rulerMax + 1 }, (_, tick) => {
                const x = 40 + (tick / level.rulerMax) * 680;
                const lit = (round.hinted || round.answered) && tick >= level.start && tick <= level.end;
                return (
                  <g key={tick}>
                    <line x1={x} y1={106} x2={x} y2={138} className={lit ? 'ma-tick ma-tick-lit' : 'ma-tick'} />
                    <text x={x} y={172} textAnchor='middle' className='ma-tick-num'>
                      {tick}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {(level.mode === 'cover-area' || level.mode === 'compute-area') && (
          <div className='ma-area-scene'>
            <span className='ma-dim-top'>{formatInteger(level.width)}</span>
            <span className='ma-dim-left'>{formatInteger(level.height)}</span>
            <div
              className='ma-rect'
              data-tone={level.tone}
              data-gridded={level.mode === 'cover-area' || round.hinted || round.answered}
              style={{ '--ma-cols': level.width, '--ma-rows': level.height } as CSSProperties}
            >
              {level.mode === 'cover-area'
                ? Array.from({ length: level.width * level.height }, (_, index) => {
                    const covered = filledCells.has(index) || round.answered || round.hinted;
                    return (
                      <button
                        key={index}
                        type='button'
                        className='ma-cell-btn'
                        data-covered={covered}
                        aria-pressed={covered}
                        aria-label={formatInteger(index + 1)}
                        onClick={() => toggleCell(index)}
                      />
                    );
                  })
                : (round.hinted || round.answered) &&
                  Array.from({ length: level.width * level.height }, (_, index) => (
                    <span key={index} className='ma-cell-static' />
                  ))}
            </div>
          </div>
        )}

        {level.mode === 'missing-side' && (
          <div className='ma-area-scene ma-missing-scene'>
            <span className='ma-dim-top'>
              <Blank value={level.missingSide} filled={round.answered} />
            </span>
            <span className='ma-dim-left'>{formatInteger(level.knownSide)}</span>
            <div
              className='ma-rect ma-rect-missing'
              data-tone={level.tone}
              style={{ '--ma-cols': level.missingSide, '--ma-rows': level.knownSide } as CSSProperties}
            >
              <span className='ma-area-badge'>
                <span>{t(strings.areaLabel)}</span>
                <span>{formatInteger(level.area)}</span>
              </span>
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
