import { useEffect, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import {
  isShape,
  type GrowLevel,
  type GrowRuleId,
  type GrowVisual,
  type PatternItem,
  type RepeatLevel,
  type WhatComesNextLevel,
} from './level.ts';
import { shapeName, ShapePicture } from './ShapePicture.tsx';
import { strings } from './strings.ts';
import './whatComesNext.css';

function nameOf(item: PatternItem): readonly SpokenHandle[] {
  return isShape(item) ? shapeName(item) : [emojiNames[item]];
}

function Item({ item }: { item: PatternItem }) {
  return isShape(item) ? <ShapePicture shape={item} /> : <Emoji id={item} />;
}

const RULE_STRINGS: Readonly<Record<GrowRuleId, SpokenHandle>> = {
  'add-3': strings.ruleAddThree,
  'add-4': strings.ruleAddFour,
  'add-5': strings.ruleAddFive,
  'add-6': strings.ruleAddSix,
  'add-7': strings.ruleAddSeven,
  'add-9': strings.ruleAddNine,
  double: strings.ruleDouble,
  'times-3': strings.ruleTimesThree,
  staircase: strings.ruleStaircase,
  squares: strings.ruleSquares,
  'growing-step': strings.ruleGrowingStep,
  'double-plus-one': strings.ruleDoublePlusOne,
  'sum-last-two': strings.ruleSumLastTwo,
};

/** Triangular number k -> number of columns (1 -> 1, 3 -> 2, 6 -> 3, ...). */
function staircaseColumns(count: number): number[] {
  const columns: number[] = [];
  let remaining = count;
  let height = 1;
  while (remaining > 0) {
    const col = Math.min(height, remaining);
    columns.push(col);
    remaining -= col;
    height += 1;
  }
  return columns;
}

/** A visual cluster of blocks representing `count` in a growing pattern term. */
function GrowTermVisual({ count, visual }: { count: number; visual: GrowVisual }) {
  // Large counts show a clean grouped bar icon with the numeral so squares never shrink to specks.
  if (visual === 'staircase') {
    const cols = staircaseColumns(count);
    const maxH = Math.max(...cols);
    const cell = 100 / Math.max(cols.length, maxH, 4);
    const pad = cell * 0.1;
    const size = cell - pad * 2;
    const totalW = cols.length * cell;
    const startX = (100 - totalW) / 2;
    return (
      <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false' className='wn-grow-svg'>
        {cols.flatMap((colH, colIdx) =>
          Array.from({ length: colH }, (_, rowIdx) => (
            <rect
              key={`${String(colIdx)}-${String(rowIdx)}`}
              x={startX + colIdx * cell + pad}
              y={100 - (rowIdx + 1) * cell + pad}
              width={size}
              height={size}
              rx={Math.min(4, size * 0.2)}
              className={colIdx === cols.length - 1 ? 'wn-block-accent' : 'wn-block'}
            />
          )),
        )}
      </svg>
    );
  }

  if (visual === 'grid') {
    const side = Math.round(Math.sqrt(count));
    if (side * side === count && side <= 6) {
      const cell = 88 / Math.max(side, 2);
      const pad = cell * 0.1;
      const size = cell - pad * 2;
      const start = (100 - side * cell) / 2;
      return (
        <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false' className='wn-grow-svg'>
          {Array.from({ length: side }, (_row, r) =>
            Array.from({ length: side }, (_col, c) => (
              <rect
                key={`${String(r)}-${String(c)}`}
                x={start + c * cell + pad}
                y={start + r * cell + pad}
                width={size}
                height={size}
                rx={Math.min(4, size * 0.2)}
                className={r === side - 1 || c === side - 1 ? 'wn-block-accent' : 'wn-block'}
              />
            )),
          )}
        </svg>
      );
    }
  }

  if (count <= 24) {
    const cols = count <= 4 ? count : count <= 9 ? Math.ceil(Math.sqrt(count)) : count <= 16 ? 4 : 5;
    const rows = Math.ceil(count / cols);
    const cell = 90 / Math.max(cols, rows, 3);
    const pad = cell * 0.12;
    const size = cell - pad * 2;
    const startX = (100 - cols * cell) / 2;
    const startY = (100 - rows * cell) / 2;
    return (
      <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false' className='wn-grow-svg'>
        {Array.from({ length: count }, (_, idx) => {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          return (
            <rect
              key={idx}
              x={startX + c * cell + pad}
              y={startY + r * cell + pad}
              width={size}
              height={size}
              rx={Math.min(4, size * 0.2)}
              className='wn-block'
            />
          );
        })}
      </svg>
    );
  }

  // Counts above 24 draw proportional stacked bars so the growth stays unmistakable.
  const height = Math.max(22, Math.min(86, Math.round((count / 81) * 80) + 12));
  return (
    <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false' className='wn-grow-svg'>
      <rect x='18' y={94 - height} width='64' height={height} rx='8' className='wn-block-accent' />
    </svg>
  );
}

function RepeatRound({ level, kit }: { level: RepeatLevel; kit: ActivityProps<WhatComesNextLevel>['kit'] }) {
  const lastUnit = level.shown.slice(-level.unit.length);
  const tail = [...lastUnit, level.answer].flatMap(nameOf);
  const round = useChoiceRound<PatternItem>(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: tail,
    onWrong: (choice) => nameOf(choice),
    explain: [...lastUnit.map(nameOf), nameOf(level.answer)],
  });
  const slots = level.shown.length + 1;
  return (
    <div className='wn-stage' style={{ '--wn-slots': slots, '--wn-choices': level.choices.length } as CSSProperties}>
      <ol className='wn-row' aria-label={t(strings.pattern)}>
        {level.shown.map((item, index) => (
          <li key={index} className='wn-item' data-item={item}>
            <Item item={item} />
          </li>
        ))}
        <li className='wn-item wn-next' data-next={round.answered ? level.answer : ''} aria-label={t(strings.next)}>
          {round.answered ? <Item item={level.answer} /> : <QuestionMark />}
        </li>
      </ol>
      <ChoiceRow
        kind='picture'
        items={level.choices.map((item) => ({ key: item, content: <Item item={item} />, say: nameOf(item) }))}
        round={round}
        kit={kit}
        label={t(strings.choices)}
      />
    </div>
  );
}

function GrowRound({ level, kit }: { level: GrowLevel; kit: ActivityProps<WhatComesNextLevel>['kit'] }) {
  const ruleLine = RULE_STRINGS[level.rule];
  const round = useChoiceRound<number>(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [numberHandle(level.answer), ruleLine],
    onWrong: (choice) => [numberHandle(choice)],
    explain: [[ruleLine], [numberHandle(level.answer)]],
  });

  useEffect(() => {
    kit.setInstruction(strings.growInstruction);
  }, [kit]);

  const slots = level.shown.length + 1;
  return (
    <div
      className='wn-stage wn-grow-stage'
      style={{ '--wn-slots': slots, '--wn-choices': level.choices.length } as CSSProperties}
    >
      <ol className='wn-row wn-grow-row' aria-label={t(strings.pattern)}>
        {level.shown.map((count, index) => (
          <li key={index} className='wn-item wn-grow-item' data-item={String(count)}>
            <GrowTermVisual count={count} visual={level.visual} />
            <span className='wn-grow-count'>{t(numberHandle(count))}</span>
          </li>
        ))}
        <li
          className='wn-item wn-grow-item wn-next'
          data-next={round.answered ? String(level.answer) : ''}
          aria-label={t(strings.next)}
        >
          {round.answered ? (
            <>
              <GrowTermVisual count={level.answer} visual={level.visual} />
              <span className='wn-grow-count'>{t(numberHandle(level.answer))}</span>
            </>
          ) : (
            <QuestionMark />
          )}
        </li>
      </ol>
      {round.answered && <p className='wn-rule-note'>{t(ruleLine)}</p>}
      <ChoiceRow
        kind='number'
        items={level.choices.map((value) => ({
          key: value,
          content: t(numberHandle(value)),
          say: [numberHandle(value)],
        }))}
        round={round}
        kit={kit}
        label={t(strings.choices)}
      />
    </div>
  );
}

/**
 * Repeating patterns of pictures or shapes (ages 3 to 8), or growing patterns of squares,
 * staircases, grids, and doubling blocks (ages 9 to 12).
 */
export default function WhatComesNextActivity({ level, kit }: ActivityProps<WhatComesNextLevel>) {
  if (level.mode === 'grow') return <GrowRound level={level} kit={kit} />;
  return <RepeatRound level={level} kit={kit} />;
}

function QuestionMark() {
  return (
    <svg viewBox='0 0 100 100' aria-hidden='true' focusable='false' className='wn-question'>
      <path d='M34 36c0-10 7-17 16-17s16 6 16 15c0 12-14 13-14 26' />
      <circle cx='52' cy='76' r='5' />
    </svg>
  );
}
