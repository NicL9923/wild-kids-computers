import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { emojiNames, feedback } from '../../../../core/strings/shared/index.ts';
import { sortRowsHighToLow, type CountChartLevel } from './level.ts';
import { strings } from './strings.ts';
import './countItAndChartIt.css';

const FINISH_PAUSE_MS = 1200;
const CHECK_MARK = '✓';
const MISMATCH_MARK = '!';
const MINUS_SIGN = '−';
const PLUS_SIGN = '+';

/**
 * Ages 6 to 8 click each animal in the meadow to grow a live picture chart, then answer which has
 * the most (or fewest). Ages 9 to 12 enter counts into a table beside a live bar chart, sort the
 * rows from highest to lowest, and pick the answer.
 */
export default function CountItAndChartItActivity({ level, kit }: ActivityProps<CountChartLevel>) {
  const [countedKeys, setCountedKeys] = useState<readonly string[]>([]);
  const [entered, setEntered] = useState<Partial<Record<EmojiId, number>>>(() =>
    Object.fromEntries(level.categories.map((c) => [c.id, 0])),
  );
  const [mismatches, setMismatches] = useState<readonly EmojiId[]>([]);
  const [sorted, setSorted] = useState(false);
  const [tablePhase, setTablePhase] = useState<'enter' | 'sort' | 'ask'>('enter');
  const [done, setDone] = useState(false);

  const meadowDone = level.mode === 'meadow' && countedKeys.length === level.meadowItems.length;
  const asking = (level.mode === 'meadow' && meadowDone) || (level.mode === 'table' && tablePhase === 'ask');

  useEffect(() => {
    if (level.mode === 'meadow') {
      if (meadowDone) {
        kit.setInstruction(level.question === 'most' ? strings.askMost : strings.askFewest);
      }
      return;
    }
    if (tablePhase === 'enter') {
      kit.setInstruction(strings.tableInstruction);
    } else if (tablePhase === 'sort') {
      kit.setInstruction(strings.sortInstruction);
    } else {
      kit.setInstruction(level.question === 'most' ? strings.askMost : strings.askFewest);
    }
  }, [level.mode, level.question, meadowDone, tablePhase, kit]);

  function countMeadowItem(key: string): void {
    if (done || countedKeys.includes(key)) return;
    kit.play('pop');
    setCountedKeys((prev) => [...prev, key]);
  }

  function meadowCountFor(id: EmojiId): number {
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

  function pickAnswer(id: EmojiId, button: HTMLElement): void {
    if (!asking || done) return;
    if (id !== level.answer) {
      const hint =
        level.mode === 'meadow'
          ? level.question === 'most'
            ? strings.tryMostMeadow
            : strings.tryFewestMeadow
          : level.question === 'most'
            ? strings.tryMostBar
            : strings.tryFewestBar;
      kit.feedback.wrong({ at: button, say: hint });
      return;
    }
    setDone(true);
    kit.feedback.correct({ at: button, say: feedback.thatsIt });
    kit.scope.setTimeout(() => kit.roundComplete(), FINISH_PAUSE_MS);
  }

  const baseRows = level.categories.map((cat) => ({
    ...cat,
    value: level.mode === 'meadow' ? meadowCountFor(cat.id) : (entered[cat.id] ?? 0),
  }));
  const displayRows = sorted ? sortRowsHighToLow(baseRows.map((row) => ({ ...row, count: row.value }))) : baseRows;
  const maxBar = Math.max(1, ...level.categories.map((cat) => cat.count), ...baseRows.map((row) => row.value));

  return (
    <div className='cic-stage'>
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
          <div className='cic-panel-title'>
            {t(asking ? (level.question === 'most' ? strings.askMost : strings.askFewest) : strings.chartLabel)}
          </div>

          <div className='cic-chart-rows'>
            {displayRows.map((row) => {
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

              return asking ? (
                <button
                  key={row.id}
                  type='button'
                  className='cic-chart-row'
                  data-ask='true'
                  data-chart-choice={row.id}
                  aria-label={t(emojiNames[row.id])}
                  onClick={(event) => pickAnswer(row.id, event.currentTarget)}
                >
                  {inner}
                </button>
              ) : (
                <div key={row.id} className='cic-chart-row' data-chart-row={row.id}>
                  {inner}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
