import { t } from '../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../core/strings/shared/index.ts';
import type { ChoiceItem } from '../choice/ChoiceRow.tsx';

/**
 * The buttons of a number row. Each one says its number when the pointer rests on it or it gets
 * focus, so a child who cannot read the numeral still knows what it is.
 */
export function numberItems(choices: readonly number[]): ChoiceItem<number>[] {
  return choices.map((choice) => {
    const handle = numberHandle(choice);
    return { key: choice, content: t(handle), say: [handle] };
  });
}
