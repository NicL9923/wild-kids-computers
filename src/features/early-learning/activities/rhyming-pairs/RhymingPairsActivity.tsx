import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { strings as emojiNames } from '../../../../core/strings/shared/emoji.ts';
import { CheckMark } from '../../reading/CheckMark.tsx';
import { ANSWER_PAUSE_MS, TRIES_BEFORE_HINT } from '../../choice/rules.ts';
import type { Card, RhymingPairsLevel } from './level.ts';
import { strings } from './strings.ts';
import { missLine } from '../../missLine.ts';
import '../../reading/reading.css';

/**
 * Picture cards that say their names under the pointer. At the start of each round, the voice
 * reads every picture once in screen order while its card lights up. With a finger or pen, the
 * first tap on a card not yet tapped only says its name; the second tap picks it. The child
 * picks one card, then the card that rhymes with it. A match says both names, so the child hears
 * the rhyme, and both cards rest with a check. A card that does not rhyme says its name and the
 * first card stays picked, so the child can listen again. After two misses the rhyming card
 * stands out.
 */
export default function RhymingPairsActivity({ level, kit }: ActivityProps<RhymingPairsLevel>) {
  const [picked, setPicked] = useState<Card | null>(null);
  const [matched, setMatched] = useState<ReadonlySet<string>>(() => new Set());
  const [heard, setHeard] = useState<ReadonlySet<string>>(() => new Set());
  const [lit, setLit] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const pointerKind = useRef<'mouse' | 'touch'>('mouse');
  const interacted = useRef(false);
  // After two misses, the card that rhymes with the picked one stands out.
  const hintFor = picked !== null && misses >= TRIES_BEFORE_HINT ? picked : null;
  const columns = level.cards.length <= 4 ? level.cards.length : Math.ceil(level.cards.length / 2);
  const rows = Math.ceil(level.cards.length / columns);

  useEffect(() => {
    // Run on the next tick so the shell's mount instruction does not cancel this read-through.
    kit.scope.setTimeout(() => {
      if (interacted.current) return;
      const handles = [strings.instruction, ...level.cards.map((card) => emojiNames[card.word])];
      void kit
        .speakSequence(handles, (index) => {
          if (kit.scope.disposed || interacted.current) return;
          setLit(index > 0 ? (level.cards[index - 1]?.word ?? null) : null);
        })
        .then(() => {
          if (!kit.scope.disposed) setLit(null);
          return undefined;
        });
    }, 0);
  }, [kit, level.cards]);

  function press(card: Card, element: HTMLElement): void {
    if (matched.has(card.word) || matched.size === level.cards.length) return;
    interacted.current = true;
    setLit(null);
    const name = emojiNames[card.word];
    if (pointerKind.current === 'touch' && !heard.has(card.word)) {
      setHeard((current) => new Set(current).add(card.word));
      kit.play('tap');
      void kit.speak(name);
      return;
    }
    if (picked === null || picked.word === card.word) {
      setPicked(picked === null ? card : null);
      setMisses(0);
      kit.play('tap');
      void kit.speak(name);
      return;
    }
    if (picked.rhyme === card.rhyme) {
      const next = new Set(matched).add(picked.word).add(card.word);
      setMatched(next);
      setPicked(null);
      setMisses(0);
      kit.feedback.correct({ at: element });
      void kit.speakSequence([emojiNames[picked.word], name]);
      if (next.size === level.cards.length) kit.scope.setTimeout(() => kit.roundComplete(), ANSWER_PAUSE_MS);
      return;
    }
    const nextMisses = misses + 1;
    setMisses(nextMisses);
    kit.feedback.wrong({ at: element });
    if (nextMisses === TRIES_BEFORE_HINT) kit.hint();
    void kit.speakSequence(missLine([name], nextMisses === TRIES_BEFORE_HINT));
  }

  const layout = { '--rd-columns': columns, '--rd-rows': rows } as CSSProperties;
  return (
    <div className='rd-stage rd-stage-board' data-resting={matched.size === level.cards.length}>
      <div className='rd-board'>
        <ul className='rd-cards' style={layout} aria-label={t(strings.cards)}>
          {level.cards.map((card) => {
            const isMatched = matched.has(card.word);
            return (
              <li key={card.word}>
                <button
                  type='button'
                  className='rd-card'
                  data-card={card.word}
                  data-matched={isMatched}
                  data-lit={lit === card.word}
                  data-heard={heard.has(card.word)}
                  data-hint={
                    hintFor !== null && !isMatched && card.rhyme === hintFor.rhyme && card.word !== hintFor.word
                  }
                  aria-pressed={picked?.word === card.word}
                  aria-disabled={isMatched}
                  onPointerDown={(event) => {
                    pointerKind.current = event.pointerType === 'mouse' ? 'mouse' : 'touch';
                  }}
                  onKeyDown={() => {
                    pointerKind.current = 'mouse';
                  }}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') void kit.speakLabel(emojiNames[card.word]);
                  }}
                  onFocus={() => {
                    if (pointerKind.current === 'mouse') void kit.speakLabel(emojiNames[card.word]);
                  }}
                  onClick={(event) => press(card, event.currentTarget)}
                >
                  <Emoji id={card.word} />
                  {isMatched && <CheckMark className='rd-card-check' />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
