import type { CSSProperties, ReactNode } from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import type { ChoiceRound } from './useChoiceRound.ts';
import './choice.css';

export interface ChoiceItem<K> {
  readonly key: K;
  /** What the button shows: a numeral, a letter, a word, or a picture that carries its own name. */
  readonly content: ReactNode;
  /** The accessible name, when the content does not carry one. */
  readonly name?: string;
  /** Said when the pointer rests on the button or it gets focus, and after a wrong pick, since a
   * finger has no hover. Leave out to stay quiet. */
  readonly say?: readonly SpokenHandle[];
  /** Optional spoken reason why this choice is wrong, said on the first miss from age 6. */
  readonly why?: SpokenHandle | readonly SpokenHandle[];
}

/** What the buttons hold, which decides their size and type. */
export type ChoiceKind = 'number' | 'letter' | 'word' | 'picture' | 'time' | 'fraction' | 'sentence';

/**
 * The row of big answer buttons every pick-one round shares. A wrong pick steps back with a
 * dashed edge, the answer stands out with a thick edge once the round hints at it, and the right
 * pick stays marked. None of these is color alone.
 */
export function ChoiceRow<K extends string | number>({
  items,
  round,
  kit,
  label,
  kind,
}: {
  items: readonly ChoiceItem<K>[];
  round: ChoiceRound<K>;
  kit: Pick<ActivityKit<unknown>, 'speakLabel'>;
  /** The group's accessible name. */
  label: string;
  kind: ChoiceKind;
}) {
  return (
    <fieldset
      className='el-choices'
      data-kind={kind}
      data-resting={round.resting}
      aria-label={label}
      style={{ '--el-count': items.length } as CSSProperties}
    >
      {items.map((item) => {
        const { say } = item;
        const speak = say === undefined ? undefined : () => void kit.speakLabel(say);
        return (
          <button
            key={item.key}
            type='button'
            className='el-choice'
            data-choice={item.key}
            aria-label={item.name}
            onPointerEnter={speak}
            onFocus={speak}
            {...round.button(item.key, say, item.why)}
          >
            {item.content}
          </button>
        );
      })}
    </fieldset>
  );
}
