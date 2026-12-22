import { useEffect, useState } from 'react';
import type { ActivityKit } from '../../../../activityShell/kit.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { ANSWER_PAUSE_MS, TRIES_BEFORE_HINT } from '../../choice/rules.ts';
import { columnsOf, type SumLevel } from './level.ts';
import { sentence, whyColumn } from './speech.ts';

type ColumnKit = Pick<
  ActivityKit<unknown>,
  'feedback' | 'hint' | 'speakSequence' | 'speak' | 'scope' | 'roundComplete'
>;

/**
 * Writing an answer one column at a time, the ones first. A wrong digit is set aside for that
 * column; after two, the right one stands out and the column is explained. The number keys work
 * as well as the buttons.
 */
export function useColumns(kit: ColumnKit, level: SumLevel) {
  const columns = columnsOf(level);
  const [place, setPlace] = useState(0);
  const [tried, setTried] = useState<ReadonlySet<number>>(() => new Set());
  const [explaining, setExplaining] = useState(false);
  const done = place >= columns.length;
  const column = columns[place];
  const hinted = tried.size >= TRIES_BEFORE_HINT;

  function write(digit: number, element?: HTMLElement): void {
    if (column === undefined || tried.has(digit)) return;
    const at = element === undefined ? undefined : { at: element };
    if (digit === column.digit) {
      kit.feedback.correct(at);
      setTried(new Set());
      setExplaining(false);
      setPlace(place + 1);
      if (place + 1 < columns.length) return;
      void kit.speakSequence(sentence(level));
      kit.scope.setTimeout(() => kit.roundComplete(), ANSWER_PAUSE_MS);
      return;
    }
    const next = new Set(tried).add(digit);
    setTried(next);
    if (next.size !== TRIES_BEFORE_HINT) {
      kit.feedback.wrong({ ...at, say: feedback.tryAnother });
      return;
    }
    kit.feedback.wrong(at);
    kit.hint();
    setExplaining(true);
    void kit.speakSequence([feedback.hereItIs, ...whyColumn(level.operation, place, column).flat()]);
  }

  useEffect(() =>
    kit.scope.listen(window, 'keydown', (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^\d$/.test(event.key)) write(Number(event.key));
    }),
  );

  return { columns, place, tried, hinted, explaining, done, write };
}
