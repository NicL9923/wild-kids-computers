import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { emojiNames, feedback } from '../../../../core/strings/shared/index.ts';
import {
  sortRowsHighToLow,
  type ChartChoice,
  type ChartItemId,
  type CountChartLevel,
  type DayId,
  type InvestigationId,
  type MonthId,
} from './level.ts';
import { strings } from './strings.ts';
import './countItAndChartIt.css';

const FINISH_PAUSE_MS = 1200;
const TRIES_BEFORE_HINT = 2;
const CHECK_MARK = '✓';
const MISMATCH_MARK = '!';
const MINUS_SIGN = '−';
const PLUS_SIGN = '+';
const MISSING_DASH = '—';

const DAY_LABELS: Readonly<Record<DayId, StringHandle>> = {
  mon: strings.dayMon,
  tue: strings.dayTue,
  wed: strings.dayWed,
  thu: strings.dayThu,
  fri: strings.dayFri,
  sat: strings.daySat,
  sun: strings.daySun,
};

const MONTH_LABELS: Readonly<Record<MonthId, SpokenHandle>> = {
  march: strings.monthMarch,
  april: strings.monthApril,
  may: strings.monthMay,
  june: strings.monthJune,
  july: strings.monthJuly,
  august: strings.monthAugust,
};

const SCALE_LABELS: Readonly<Record<2 | 5 | 10, SpokenHandle>> = {
  2: strings.scaleBy2,
  5: strings.scaleBy5,
  10: strings.scaleBy10,
};

const INV_NOTES: Readonly<Record<InvestigationId, SpokenHandle>> = {
  'meadow-rain': strings['inv-rain-note'],
  'trail-visitors': strings['inv-trail-note'],
  'garden-harvest': strings['inv-garden-note'],
  'sunshine-days': strings['inv-sun-note'],
};

const INV_ROW_LABELS: Readonly<Record<string, StringHandle>> = {
  march: strings.monthMarch,
  april: strings.monthApril,
  may: strings.monthMay,
  june: strings.monthJune,
  july: strings.monthJuly,
  august: strings.monthAugust,
  creek: strings.invRowCreek,
  oak: strings.invRowOak,
  pine: strings.invRowPine,
  hill: strings.invRowHill,
  carrot: strings.invRowCarrot,
  tomato: strings.invRowTomato,
  peas: strings.invRowPeas,
  pepper: strings.invRowPepper,
};

function rowLabel(id: string): string {
  return t(INV_ROW_LABELS[id] ?? strings.thingColumn);
}

function spokenByKey(key: string): SpokenHandle {
  const table: Readonly<Record<string, SpokenHandle | StringHandle>> = strings;
  const found = table[key];
  return found !== undefined && found.kind === 'spoken' ? found : strings.instruction;
}

const PLURAL_NAMES: Readonly<Record<ChartItemId, SpokenHandle>> = {
  frog: strings['plural-frog'],
  butterfly: strings['plural-butterfly'],
  rabbit: strings['plural-rabbit'],
  snail: strings['plural-snail'],
  ladybug: strings['plural-ladybug'],
  duck: strings['plural-duck'],
  fish: strings['plural-fish'],
  turtle: strings['plural-turtle'],
  crab: strings['plural-crab'],
  bee: strings['plural-bee'],
  tulip: strings['plural-tulip'],
  sunflower: strings['plural-sunflower'],
  caterpillar: strings['plural-caterpillar'],
  ant: strings['plural-ant'],
  apple: strings['plural-apple'],
  banana: strings['plural-banana'],
  pear: strings['plural-pear'],
  orange: strings['plural-orange'],
  strawberry: strings['plural-strawberry'],
  cherries: strings['plural-cherries'],
  sun: strings['plural-sun'],
  cloud: strings['plural-cloud'],
  rain: strings['plural-rain'],
  wind: strings['plural-wind'],
};

function howManyMoreHandles(pair: readonly [ChartItemId, ChartItemId]): readonly SpokenHandle[] {
  return [strings.askHowManyMoreLead, PLURAL_NAMES[pair[0]], strings.askThan, PLURAL_NAMES[pair[1]]];
}

function howManyMoreText(pair: readonly [ChartItemId, ChartItemId]): string {
  return `${t(strings.askHowManyMoreLead)} ${t(PLURAL_NAMES[pair[0]])} ${t(strings.askThan)} ${t(PLURAL_NAMES[pair[1]])}?`;
}

function tickMarks(scale: 2 | 5 | 10, maxTick: number): number[] {
  const ticks: number[] = [];
  for (let v = 0; v <= maxTick; v += scale) ticks.push(v);
  return ticks;
}

type MeadowOrTableLevel = Extract<CountChartLevel, { readonly mode: 'meadow' | 'table' }>;
type WeatherWeekLevel = Extract<CountChartLevel, { readonly mode: 'weather-week' }>;
type ScaledBarsLevel = Extract<CountChartLevel, { readonly mode: 'scaled-bars' }>;
type WeatherMonthsLevel = Extract<CountChartLevel, { readonly mode: 'weather-months' }>;
type InvestigateLevel = Extract<CountChartLevel, { readonly mode: 'investigate' }>;

export default function CountItAndChartItActivity(props: ActivityProps<CountChartLevel>) {
  switch (props.level.mode) {
    case 'meadow':
    case 'table':
      return <MeadowOrTableView level={props.level} band={props.band} kit={props.kit} />;
    case 'weather-week':
      return <WeatherWeekView level={props.level} band={props.band} kit={props.kit} />;
    case 'scaled-bars':
      return <ScaledBarsView level={props.level} band={props.band} kit={props.kit} />;
    case 'weather-months':
      return <WeatherMonthsView level={props.level} band={props.band} kit={props.kit} />;
    case 'investigate':
      return <InvestigateView level={props.level} band={props.band} kit={props.kit} />;
    default:
      return props.level satisfies never;
  }
}

function MeadowOrTableView({ level, kit }: ActivityProps<MeadowOrTableLevel>) {
  const [countedKeys, setCountedKeys] = useState<readonly string[]>([]);
  const [entered, setEntered] = useState<Partial<Record<EmojiId, number>>>(() =>
    Object.fromEntries(level.categories.map((c) => [c.id, 0])),
  );
  const [mismatches, setMismatches] = useState<readonly EmojiId[]>([]);
  const [sorted, setSorted] = useState(false);
  const [tablePhase, setTablePhase] = useState<'enter' | 'sort' | 'ask'>('enter');
  const [litAnswer, setLitAnswer] = useState<EmojiId | number | null>(null);
  const [done, setDone] = useState(false);
  const tries = useRef(0);

  const meadowDone = level.mode === 'meadow' && countedKeys.length === level.meadowItems.length;
  const asking = (level.mode === 'meadow' && meadowDone) || (level.mode === 'table' && tablePhase === 'ask');

  useEffect(() => {
    if (level.mode === 'meadow') {
      if (meadowDone) {
        if (level.question === 'how-many-more' && level.comparePair !== null) {
          kit.setInstruction(howManyMoreHandles(level.comparePair));
        } else {
          kit.setInstruction(level.question === 'most' ? strings.askMost : strings.askFewest);
        }
      }
      return;
    }
    if (tablePhase === 'enter') {
      kit.setInstruction(strings.tableInstruction);
    } else if (tablePhase === 'sort') {
      kit.setInstruction(strings.sortInstruction);
    } else if (level.question === 'how-many-more' && level.comparePair !== null) {
      kit.setInstruction(howManyMoreHandles(level.comparePair));
    } else {
      kit.setInstruction(level.question === 'most' ? strings.askMost : strings.askFewest);
    }
  }, [level.mode, level.question, level.comparePair, meadowDone, tablePhase, kit]);

  function countMeadowItem(key: string): void {
    if (done || countedKeys.includes(key)) return;
    kit.play('pop');
    setCountedKeys((prev) => [...prev, key]);
  }

  function meadowCountFor(id: EmojiId): number {
    if (level.mode !== 'meadow') return 0;
    return level.meadowItems.filter((item) => item.id === id && countedKeys.includes(item.key)).length;
  }

  function updateEntry(id: EmojiId, nextValue: number): void {
    if (tablePhase !== 'enter') return;
    const clamped = Math.min(Math.max(Number.isFinite(nextValue) ? Math.trunc(nextValue) : 0, 0), 12);
    setEntered((prev) => ({ ...prev, [id]: clamped }));
    setMismatches((prev) => prev.filter((item) => item !== id));
  }

  function checkTable(button: HTMLElement): void {
    const wrong = level.categories.filter((cat) => (entered[cat.id] ?? 0) !== cat.count).map((cat) => cat.id);
    if (wrong.length > 0) {
      setMismatches(wrong);
      kit.feedback.wrong({ at: button, say: strings.checkCountsNudge });
      return;
    }
    setMismatches([]);
    kit.feedback.correct({ at: button });
    setTablePhase('sort');
  }

  function sortTable(button: HTMLElement): void {
    setSorted(true);
    kit.feedback.correct({ at: button });
    setTablePhase('ask');
  }

  function pickAnswer(choice: EmojiId | number, button: HTMLElement): void {
    if (!asking || done) return;
    if (choice !== level.answer) {
      tries.current += 1;
      const hint =
        level.question === 'how-many-more'
          ? strings.tryDifference
          : level.mode === 'meadow'
            ? level.question === 'most'
              ? strings.tryMostMeadow
              : strings.tryFewestMeadow
            : level.question === 'most'
              ? strings.tryMostBar
              : strings.tryFewestBar;
      kit.feedback.wrong({ at: button, say: hint });
      if (tries.current >= TRIES_BEFORE_HINT) {
        setLitAnswer(level.answer);
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    setDone(true);
    setLitAnswer(null);
    kit.feedback.correct({ at: button, say: feedback.thatsIt });
    kit.scope.setTimeout(() => kit.roundComplete(), FINISH_PAUSE_MS);
  }

  const baseRows = level.categories.map((cat) => ({
    ...cat,
    value: level.mode === 'meadow' ? meadowCountFor(cat.id) : (entered[cat.id] ?? 0),
  }));
  const displayRows = sorted ? sortRowsHighToLow(baseRows.map((row) => ({ ...row, count: row.value }))) : baseRows;
  const maxBar = Math.max(1, ...level.categories.map((cat) => cat.count), ...baseRows.map((row) => row.value));

  const chartHeading = !asking
    ? t(strings.chartLabel)
    : level.question === 'how-many-more' && level.comparePair !== null
      ? howManyMoreText(level.comparePair)
      : t(level.question === 'most' ? strings.askMost : strings.askFewest);

  return (
    <div className='cic-stage' data-mode={level.mode} data-resting={done}>
      <div className='cic-board'>
        <section
          className='cic-panel'
          aria-label={t(level.mode === 'meadow' ? strings.meadowLabel : strings.tableLabel)}
        >
          <div className='cic-panel-title'>
            <span>{t(level.mode === 'meadow' ? strings.meadowLabel : strings.tableLabel)}</span>
            {level.mode === 'table' && tablePhase === 'enter' && (
              <button
                type='button'
                className='cic-button'
                data-action='check-table'
                onClick={(event) => checkTable(event.currentTarget)}
              >
                {t(strings.checkTable)}
              </button>
            )}
            {level.mode === 'table' && tablePhase === 'sort' && (
              <button
                type='button'
                className='cic-button'
                data-action='sort-table'
                data-highlight='true'
                onClick={(event) => sortTable(event.currentTarget)}
              >
                {t(strings.sortByCount)}
              </button>
            )}
          </div>

          {level.mode === 'meadow' ? (
            <div className='cic-meadow'>
              {level.meadowItems.map((item) => {
                const isCounted = countedKeys.includes(item.key);
                return (
                  <button
                    key={item.key}
                    type='button'
                    className='cic-animal'
                    data-meadow-item={item.id}
                    data-counted={isCounted}
                    style={{ left: `${String(item.x)}%`, top: `${String(item.y)}%` }}
                    aria-label={t(emojiNames[item.id])}
                    aria-pressed={isCounted}
                    onClick={() => countMeadowItem(item.key)}
                  >
                    <Emoji id={item.id} decorative className='cic-animal-art' />
                    {isCounted && (
                      <span className='cic-check-dot' aria-hidden='true'>
                        {CHECK_MARK}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <section className='cic-data-strip' aria-label={t(strings.dataLabel)}>
                {level.categories.map((cat) => (
                  <div key={cat.id} className='cic-data-group' data-data-group={cat.id}>
                    {Array.from({ length: cat.count }, (_, idx) => (
                      <Emoji key={idx} id={cat.id} className='cic-data-art' />
                    ))}
                  </div>
                ))}
              </section>

              <table className='cic-table'>
                <thead>
                  <tr>
                    <th>{t(strings.thingColumn)}</th>
                    <th>{t(strings.countColumn)}</th>
                  </tr>
                </thead>
                <tbody>
                  {displayRows.map((row) => {
                    const isMismatch = mismatches.includes(row.id);
                    const errorId = `cic-err-${row.id}`;
                    return (
                      <tr key={row.id} className='cic-table-row' data-table-row={row.id} data-mismatch={isMismatch}>
                        <td>
                          <span className='cic-row-head'>
                            <Emoji id={row.id} decorative className='cic-row-art' />
                            <span>{t(emojiNames[row.id])}</span>
                          </span>
                        </td>
                        <td>
                          <div className='cic-count-cell'>
                            <div className='cic-num-controls'>
                              <button
                                type='button'
                                className='cic-step-btn'
                                aria-label={t(strings.countOneLess)}
                                disabled={tablePhase !== 'enter' || row.value <= 0}
                                onClick={() => updateEntry(row.id, row.value - 1)}
                              >
                                {MINUS_SIGN}
                              </button>
                              <input
                                type='number'
                                inputMode='numeric'
                                min={0}
                                max={12}
                                className='cic-num-input'
                                data-count-input={row.id}
                                aria-label={t(emojiNames[row.id])}
                                aria-invalid={isMismatch ? true : undefined}
                                aria-describedby={isMismatch ? errorId : undefined}
                                value={row.value}
                                disabled={tablePhase !== 'enter'}
                                onChange={(event) => updateEntry(row.id, Number(event.currentTarget.value))}
                              />
                              <button
                                type='button'
                                className='cic-step-btn'
                                aria-label={t(strings.countOneMore)}
                                disabled={tablePhase !== 'enter' || row.value >= 12}
                                onClick={() => updateEntry(row.id, row.value + 1)}
                              >
                                {PLUS_SIGN}
                              </button>
                            </div>
                            {isMismatch && (
                              <span id={errorId} className='cic-row-error'>
                                <span className='cic-row-error-mark' aria-hidden='true'>
                                  {MISMATCH_MARK}
                                </span>
                                <span>{t(strings.checkRowShort)}</span>
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}
        </section>

        <section className='cic-panel' aria-label={t(strings.chartLabel)}>
          <div className='cic-panel-title'>{chartHeading}</div>

          <div className='cic-chart-rows'>
            {displayRows.map((row) => {
              const compared = asking && level.comparePair !== null && level.comparePair.includes(row.id);
              const inner = (
                <>
                  <span className='cic-row-head'>
                    <Emoji id={row.id} decorative className='cic-row-art' />
                    <span>{t(emojiNames[row.id])}</span>
                  </span>
                  {level.mode === 'meadow' ? (
                    <span className='cic-pips'>
                      {Array.from({ length: row.value }, (_, idx) => (
                        <Emoji key={idx} id={row.id} decorative className='cic-pip-art' />
                      ))}
                    </span>
                  ) : (
                    <span className='cic-bar-track'>
                      <span
                        className='cic-bar-fill'
                        data-color={row.colorIndex}
                        style={{ width: `${String((row.value / maxBar) * 100)}%` }}
                      />
                    </span>
                  )}
                  <span className='cic-count-num' data-bar-count={row.id}>
                    {row.value}
                  </span>
                </>
              );

              return asking && level.question !== 'how-many-more' ? (
                <button
                  key={row.id}
                  type='button'
                  className='cic-chart-row'
                  data-ask='true'
                  data-chart-choice={row.id}
                  data-highlight={litAnswer === row.id}
                  aria-label={t(emojiNames[row.id])}
                  onClick={(event) => pickAnswer(row.id, event.currentTarget)}
                >
                  {inner}
                </button>
              ) : (
                <div
                  key={row.id}
                  className='cic-chart-row'
                  data-chart-row={row.id}
                  data-compared={compared ? 'true' : undefined}
                >
                  {inner}
                </div>
              );
            })}
          </div>

          {asking && level.question === 'how-many-more' && (
            <div className='cic-num-choice-row'>
              {level.numberChoices.map((choice) => (
                <button
                  key={choice}
                  type='button'
                  className='cic-button cic-choice-btn'
                  data-number-choice={choice}
                  data-highlight={litAnswer === choice}
                  onClick={(event) => pickAnswer(choice, event.currentTarget)}
                >
                  {choice}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function WeatherWeekView({ level, kit }: ActivityProps<WeatherWeekLevel>) {
  const [countedDays, setCountedDays] = useState<readonly DayId[]>([]);
  const [litAnswer, setLitAnswer] = useState<string | number | null>(null);
  const [done, setDone] = useState(false);
  const tries = useRef(0);

  const allCounted = countedDays.length === level.days.length;

  useEffect(() => {
    if (!allCounted) {
      kit.setInstruction(strings.weatherWeekInstruction);
    } else if (level.question === 'how-many-more' && level.comparePair !== null) {
      kit.setInstruction(howManyMoreHandles(level.comparePair));
    } else {
      kit.setInstruction(strings.askMost);
    }
  }, [allCounted, level.question, level.comparePair, kit]);

  function tapDay(day: DayId): void {
    if (done || countedDays.includes(day)) return;
    kit.play('pop');
    setCountedDays((prev) => [...prev, day]);
  }

  function countFor(weather: EmojiId): number {
    return level.days.filter((d) => d.weather === weather && countedDays.includes(d.day)).length;
  }

  function pickAnswer(choice: string | number, button: HTMLElement): void {
    if (!allCounted || done) return;
    if (choice !== level.answer) {
      tries.current += 1;
      kit.feedback.wrong({
        at: button,
        say: level.question === 'how-many-more' ? strings.tryDifference : strings.tryMostMeadow,
      });
      if (tries.current >= TRIES_BEFORE_HINT) {
        setLitAnswer(level.answer);
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    setDone(true);
    setLitAnswer(null);
    kit.feedback.correct({ at: button, say: feedback.thatsIt });
    kit.scope.setTimeout(() => kit.roundComplete(), FINISH_PAUSE_MS);
  }

  const heading = !allCounted
    ? t(strings.chartLabel)
    : level.question === 'how-many-more' && level.comparePair !== null
      ? howManyMoreText(level.comparePair)
      : t(strings.askMost);

  return (
    <div className='cic-stage' data-mode='weather-week' data-resting={done}>
      <div className='cic-board'>
        <section className='cic-panel' aria-label={t(strings.weatherWeekLabel)}>
          <div className='cic-panel-title'>
            <span>{t(strings.weatherWeekLabel)}</span>
          </div>
          <div className='cic-week-grid'>
            {level.days.map((entry) => {
              const isCounted = countedDays.includes(entry.day);
              return (
                <button
                  key={entry.day}
                  type='button'
                  className='cic-day-card'
                  data-weather-day={entry.day}
                  data-counted={isCounted}
                  aria-pressed={isCounted}
                  onClick={() => tapDay(entry.day)}
                >
                  <span className='cic-day-name'>{t(DAY_LABELS[entry.day])}</span>
                  <Emoji id={entry.weather} decorative className='cic-row-art' />
                  <span className='cic-day-weather'>{t(emojiNames[entry.weather])}</span>
                  {isCounted && (
                    <span className='cic-check-dot' aria-hidden='true'>
                      {CHECK_MARK}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <section className='cic-panel' aria-label={t(strings.chartLabel)}>
          <div className='cic-panel-title'>{heading}</div>
          <div className='cic-chart-rows'>
            {level.categories.map((cat) => {
              const value = countFor(cat.id);
              const compared = allCounted && level.comparePair !== null && level.comparePair.includes(cat.id);
              const inner = (
                <>
                  <span className='cic-row-head'>
                    <Emoji id={cat.id} decorative className='cic-row-art' />
                    <span>{t(emojiNames[cat.id])}</span>
                  </span>
                  <span className='cic-pips'>
                    {Array.from({ length: value }, (_, idx) => (
                      <Emoji key={idx} id={cat.id} decorative className='cic-pip-art' />
                    ))}
                  </span>
                  <span className='cic-count-num' data-bar-count={cat.id}>
                    {value}
                  </span>
                </>
              );
              return allCounted && level.question === 'most' ? (
                <button
                  key={cat.id}
                  type='button'
                  className='cic-chart-row'
                  data-ask='true'
                  data-chart-choice={cat.id}
                  data-highlight={litAnswer === cat.id}
                  onClick={(event) => pickAnswer(cat.id, event.currentTarget)}
                >
                  {inner}
                </button>
              ) : (
                <div
                  key={cat.id}
                  className='cic-chart-row'
                  data-chart-row={cat.id}
                  data-compared={compared ? 'true' : undefined}
                >
                  {inner}
                </div>
              );
            })}
          </div>
          {allCounted && level.question === 'how-many-more' && (
            <div className='cic-num-choice-row'>
              {level.numberChoices.map((choice) => (
                <button
                  key={choice}
                  type='button'
                  className='cic-button cic-choice-btn'
                  data-number-choice={choice}
                  data-highlight={litAnswer === choice}
                  onClick={(event) => pickAnswer(choice, event.currentTarget)}
                >
                  {choice}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ScaledBarsView({ level, kit }: ActivityProps<ScaledBarsLevel>) {
  const [litAnswer, setLitAnswer] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const tries = useRef(0);
  const ticks = tickMarks(level.scale, level.maxTick);

  useEffect(() => {
    kit.setInstruction([SCALE_LABELS[level.scale], ...howManyMoreHandles(level.comparePair)]);
  }, [level.scale, level.comparePair, kit]);

  function pick(choice: number, button: HTMLElement): void {
    if (done) return;
    if (choice !== level.answer) {
      tries.current += 1;
      kit.feedback.wrong({ at: button, say: strings.tryScale });
      if (tries.current >= TRIES_BEFORE_HINT) {
        setLitAnswer(level.answer);
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    setDone(true);
    setLitAnswer(null);
    kit.feedback.correct({ at: button, say: feedback.thatsIt });
    kit.scope.setTimeout(() => kit.roundComplete(), FINISH_PAUSE_MS);
  }

  return (
    <div className='cic-stage' data-mode='scaled-bars' data-scale={level.scale} data-resting={done}>
      <div className='cic-single-panel'>
        <div className='cic-panel-title'>
          <span>{howManyMoreText(level.comparePair)}</span>
          <span className='cic-scale-pill' data-testid='cic-scale-legend'>
            {t(SCALE_LABELS[level.scale])}
          </span>
        </div>

        <div className='cic-chart-rows'>
          {level.categories.map((cat) => {
            const compared = level.comparePair.includes(cat.id);
            return (
              <div
                key={cat.id}
                className='cic-chart-row cic-scaled-row'
                data-chart-row={cat.id}
                data-compared={compared ? 'true' : undefined}
              >
                <span className='cic-row-head'>
                  <Emoji id={cat.id} decorative className='cic-row-art' />
                  <span>{t(emojiNames[cat.id])}</span>
                </span>
                <span className='cic-bar-track cic-scaled-track'>
                  <span
                    className='cic-bar-fill'
                    data-color={cat.colorIndex}
                    style={{ width: `${String((cat.count / level.maxTick) * 100)}%` }}
                  />
                </span>
              </div>
            );
          })}
          <div className='cic-axis-row' aria-hidden='true'>
            <span />
            <div className='cic-axis-ticks'>
              {ticks.map((tick) => (
                <span key={tick} className='cic-axis-tick'>
                  {tick}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className='cic-num-choice-row'>
          {level.numberChoices.map((choice) => (
            <button
              key={choice}
              type='button'
              className='cic-button cic-choice-btn'
              data-number-choice={choice}
              data-highlight={litAnswer === choice}
              onClick={(event) => pick(choice, event.currentTarget)}
            >
              {choice}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function WeatherMonthsView({ level, kit }: ActivityProps<WeatherMonthsLevel>) {
  const [litAnswer, setLitAnswer] = useState<MonthId | null>(null);
  const [done, setDone] = useState(false);
  const tries = useRef(0);
  const ticks = tickMarks(level.scale, level.maxTick);

  useEffect(() => {
    kit.setInstruction([SCALE_LABELS[level.scale], strings.weatherMonthsQuestion]);
  }, [level.scale, kit]);

  function pick(month: MonthId, button: HTMLElement): void {
    if (done) return;
    if (month !== level.answer) {
      tries.current += 1;
      kit.feedback.wrong({ at: button, say: strings.weatherMonthsTry });
      if (tries.current >= TRIES_BEFORE_HINT) {
        setLitAnswer(level.answer);
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    setDone(true);
    setLitAnswer(null);
    kit.feedback.correct({ at: button, say: feedback.thatsIt });
    kit.scope.setTimeout(() => kit.roundComplete(), FINISH_PAUSE_MS);
  }

  return (
    <div className='cic-stage' data-mode='weather-months' data-scale={level.scale} data-resting={done}>
      <div className='cic-single-panel'>
        <div className='cic-panel-title'>
          <span>{t(strings.weatherMonthsLabel)}</span>
          <span className='cic-scale-pill'>{t(SCALE_LABELS[level.scale])}</span>
        </div>

        <div className='cic-chart-rows'>
          {level.months.map((entry) => (
            <button
              key={entry.month}
              type='button'
              className='cic-chart-row cic-scaled-row'
              data-ask='true'
              data-month-choice={entry.month}
              data-highlight={litAnswer === entry.month}
              onClick={(event) => pick(entry.month, event.currentTarget)}
            >
              <span className='cic-row-head'>
                <Emoji id='rain' decorative className='cic-row-art' />
                <span>{t(MONTH_LABELS[entry.month])}</span>
              </span>
              <span className='cic-bar-track cic-scaled-track'>
                <span
                  className='cic-bar-fill'
                  data-color={entry.colorIndex}
                  style={{ width: `${String((entry.count / level.maxTick) * 100)}%` }}
                />
              </span>
            </button>
          ))}
          <div className='cic-axis-row' aria-hidden='true'>
            <span />
            <div className='cic-axis-ticks'>
              {ticks.map((tick) => (
                <span key={tick} className='cic-axis-tick'>
                  {tick}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

type InvStep = 'question' | 'clean' | 'total' | 'chart' | 'claim';

function InvestigateView({ level, kit }: ActivityProps<InvestigateLevel>) {
  const [step, setStep] = useState<InvStep>('question');
  const [badSelected, setBadSelected] = useState(false);
  const [cleaned, setCleaned] = useState(false);
  const [showTotal, setShowTotal] = useState(false);
  const [chartKind, setChartKind] = useState<ChartChoice | null>(null);
  const [lit, setLit] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const tries = useRef(0);

  useEffect(() => {
    switch (step) {
      case 'question':
        kit.setInstruction(strings.invPickQuestion);
        break;
      case 'clean':
        kit.setInstruction(strings.invSpotBadValue);
        break;
      case 'total':
        kit.setInstruction(strings.invTotalPrompt);
        break;
      case 'chart':
        kit.setInstruction(strings.invChooseChart);
        break;
      case 'claim':
        kit.setInstruction(strings.invPickClaim);
        break;
    }
  }, [step, kit]);

  function resetTries(): void {
    tries.current = 0;
    setLit(null);
  }

  function pickQuestion(key: string, button: HTMLElement): void {
    if (step !== 'question') return;
    if (key !== level.rightQuestion) {
      tries.current += 1;
      kit.feedback.wrong({ at: button, say: strings.invQuestionTry });
      if (tries.current >= TRIES_BEFORE_HINT) {
        setLit(level.rightQuestion);
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    resetTries();
    kit.feedback.correct({ at: button });
    setStep('clean');
  }

  function tapRow(rowId: string, button: HTMLElement): void {
    if (step !== 'clean' || badSelected) return;
    if (rowId !== level.badRowId) {
      tries.current += 1;
      kit.feedback.wrong({ at: button, say: strings.invSpotTry });
      if (tries.current >= TRIES_BEFORE_HINT) {
        setLit(level.badRowId);
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    resetTries();
    setBadSelected(true);
    kit.feedback.correct({ at: button, say: INV_NOTES[level.scenarioId] });
  }

  function fixBadRow(button: HTMLElement): void {
    setCleaned(true);
    kit.feedback.correct({ at: button });
    setStep('total');
  }

  function addTotal(button: HTMLElement): void {
    setShowTotal(true);
    kit.feedback.correct({ at: button });
    setStep('chart');
  }

  function pickChart(kind: ChartChoice, button: HTMLElement): void {
    if (step !== 'chart') return;
    if (kind !== level.rightChart) {
      tries.current += 1;
      kit.feedback.wrong({
        at: button,
        say: level.rightChart === 'bar' ? strings.invChartTryBar : strings.invChartTryLine,
      });
      if (tries.current >= TRIES_BEFORE_HINT) {
        setLit(level.rightChart);
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    resetTries();
    setChartKind(kind);
    kit.feedback.correct({ at: button });
    setStep('claim');
  }

  function pickClaim(key: string, button: HTMLElement): void {
    if (step !== 'claim' || done) return;
    if (key !== level.rightClaim) {
      tries.current += 1;
      kit.feedback.wrong({ at: button, say: strings.invClaimTry });
      if (tries.current >= TRIES_BEFORE_HINT) {
        setLit(level.rightClaim);
        kit.hint(feedback.hereItIs);
      }
      return;
    }
    setDone(true);
    setLit(null);
    kit.feedback.correct({ at: button, say: feedback.thatsIt });
    kit.scope.setTimeout(() => kit.roundComplete(), FINISH_PAUSE_MS);
  }

  const maxClean = Math.max(1, ...level.rows.map((r) => r.cleanValue));

  return (
    <div className='cic-stage' data-mode='investigate' data-inv-step={step} data-resting={done}>
      {step === 'question' ? (
        <div className='cic-single-panel'>
          <div className='cic-panel-title'>
            <span>{t(strings.invPickQuestion)}</span>
          </div>
          <div className='cic-claim-list'>
            {level.questionChoices.map((key) => (
              <button
                key={key}
                type='button'
                className='cic-choice-card'
                data-question-choice={key}
                data-highlight={lit === key}
                onClick={(event) => pickQuestion(key, event.currentTarget)}
              >
                {t(spokenByKey(key))}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className='cic-board'>
          <section className='cic-panel' aria-label={t(strings.tableLabel)}>
            <div className='cic-panel-title'>
              <span>{t(spokenByKey(level.rightQuestion))}</span>
            </div>
            <table className='cic-table'>
              <thead>
                <tr>
                  <th>{t(strings.thingColumn)}</th>
                  <th>{t(strings.countColumn)}</th>
                </tr>
              </thead>
              <tbody>
                {level.rows.map((row) => {
                  const shownValue = cleaned ? row.cleanValue : row.rawValue;
                  const isBad = !cleaned && row.id === level.badRowId;
                  return (
                    <tr
                      key={row.id}
                      className='cic-table-row'
                      data-inv-row={row.id}
                      data-mismatch={badSelected && isBad}
                    >
                      <td>
                        <span className='cic-row-head'>
                          <Emoji id={row.emoji} decorative className='cic-row-art' />
                          <span>{rowLabel(row.id)}</span>
                        </span>
                      </td>
                      <td>
                        {step === 'clean' && !badSelected ? (
                          <button
                            type='button'
                            className='cic-cell-btn'
                            data-clean-row={row.id}
                            data-highlight={lit === row.id}
                            onClick={(event) => tapRow(row.id, event.currentTarget)}
                          >
                            {shownValue === null ? MISSING_DASH : shownValue}
                          </button>
                        ) : (
                          <span className='cic-count-num' data-inv-value={row.id}>
                            {shownValue === null ? t(strings.invMissingCell) : shownValue}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {showTotal && (
                  <tr className='cic-total-row' data-testid='cic-total-row'>
                    <td>{t(strings.invTotalLabel)}</td>
                    <td className='cic-count-num' data-testid='cic-total-value'>
                      {level.total}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {step === 'clean' && badSelected && (
              <div className='cic-inv-note-box'>
                <p className='cic-inv-note'>{t(INV_NOTES[level.scenarioId])}</p>
                <button
                  type='button'
                  className='cic-button'
                  data-action='fix-bad-row'
                  data-highlight='true'
                  onClick={(event) => fixBadRow(event.currentTarget)}
                >
                  {t(strings.invFixButton)}
                </button>
              </div>
            )}

            {step === 'total' && (
              <div className='cic-inv-actions'>
                <button
                  type='button'
                  className='cic-button'
                  data-action='add-total'
                  data-highlight='true'
                  onClick={(event) => addTotal(event.currentTarget)}
                >
                  {t(strings.invTotalButton)}
                </button>
              </div>
            )}
          </section>

          <section className='cic-panel' aria-label={t(strings.chartLabel)}>
            <div className='cic-panel-title'>
              <span>
                {t(
                  step === 'chart'
                    ? strings.invChooseChart
                    : step === 'claim'
                      ? strings.invPickClaim
                      : strings.chartLabel,
                )}
              </span>
            </div>

            {step === 'chart' && (
              <div className='cic-claim-list'>
                <button
                  type='button'
                  className='cic-choice-card'
                  data-chart-kind='bar'
                  data-highlight={lit === 'bar'}
                  onClick={(event) => pickChart('bar', event.currentTarget)}
                >
                  {t(strings.invBarChart)}
                </button>
                <button
                  type='button'
                  className='cic-choice-card'
                  data-chart-kind='line'
                  data-highlight={lit === 'line'}
                  onClick={(event) => pickChart('line', event.currentTarget)}
                >
                  {t(strings.invLineChart)}
                </button>
              </div>
            )}

            {chartKind === 'bar' && (
              <div className='cic-chart-rows cic-inv-chart' data-rendered-chart='bar'>
                {level.rows.map((row, idx) => (
                  <div key={row.id} className='cic-chart-row'>
                    <span className='cic-row-head'>
                      <span>{rowLabel(row.id)}</span>
                    </span>
                    <span className='cic-bar-track'>
                      <span
                        className='cic-bar-fill'
                        data-color={idx}
                        style={{ width: `${String((row.cleanValue / maxClean) * 100)}%` }}
                      />
                    </span>
                    <span className='cic-count-num'>{row.cleanValue}</span>
                  </div>
                ))}
              </div>
            )}

            {chartKind === 'line' && (
              <svg
                className='cic-line-svg'
                viewBox='0 0 360 170'
                role='img'
                aria-label={t(strings.invLineChart)}
                data-rendered-chart='line'
              >
                <line x1='40' y1='132' x2='332' y2='132' className='cic-line-axis' />
                <line x1='40' y1='20' x2='40' y2='132' className='cic-line-axis' />
                <polyline
                  className='cic-line-path'
                  fill='none'
                  points={level.rows
                    .map((row, idx) => {
                      const x = 64 + idx * 82;
                      const y = 124 - (row.cleanValue / maxClean) * 90;
                      return `${String(x)},${String(Math.round(y))}`;
                    })
                    .join(' ')}
                />
                {level.rows.map((row, idx) => {
                  const x = 64 + idx * 82;
                  const y = Math.round(124 - (row.cleanValue / maxClean) * 90);
                  return (
                    <g key={row.id}>
                      <circle cx={x} cy={y} r='6' className='cic-line-dot' />
                      <text x={x} y={y - 12} textAnchor='middle' className='cic-line-val'>
                        {row.cleanValue}
                      </text>
                      <text x={x} y='152' textAnchor='middle' className='cic-line-lbl'>
                        {rowLabel(row.id)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}

            {step === 'claim' && (
              <div className='cic-claim-list'>
                {level.claimChoices.map((key) => (
                  <button
                    key={key}
                    type='button'
                    className='cic-choice-card'
                    data-claim-choice={key}
                    data-highlight={lit === key}
                    onClick={(event) => pickClaim(key, event.currentTarget)}
                  >
                    {t(spokenByKey(key))}
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
