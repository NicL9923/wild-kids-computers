import { useEffect, useRef, useState } from 'react';
import giantFoxArt from '../../../../../assets/art/activities/is-it-real/giant-fox.svg';
import flyingTurtleArt from '../../../../../assets/art/activities/is-it-real/flying-turtle.svg';
import purplePenguinArt from '../../../../../assets/art/activities/is-it-real/purple-penguin.svg';
import rainbowArcArt from '../../../../../assets/art/activities/is-it-real/rainbow-arc.svg';
import owlHeadTurnArt from '../../../../../assets/art/activities/is-it-real/owl-head-turn.svg';
import floatingIcebergArt from '../../../../../assets/art/activities/is-it-real/floating-iceberg.svg';
import meadowGlowArt from '../../../../../assets/art/activities/is-it-real/meadow-glow.svg';
import doubleTreeArt from '../../../../../assets/art/activities/is-it-real/double-tree.svg';
import missingParkDuckArt from '../../../../../assets/art/activities/is-it-real/missing-park-duck.svg';
import parkClosedRumorArt from '../../../../../assets/art/activities/is-it-real/conflicting/park-closed-rumor.svg';
import glowingOceanWavesArt from '../../../../../assets/art/activities/is-it-real/conflicting/glowing-ocean-waves.svg';
import pinkLakeEditedArt from '../../../../../assets/art/activities/is-it-real/conflicting/pink-lake-edited.svg';
import rareWhiteSquirrelArt from '../../../../../assets/art/activities/is-it-real/conflicting/rare-white-squirrel.svg';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { afterSpeech } from '../harness/afterSpeech.ts';
import { isTalkative } from '../harness/talkative.ts';
import { useStallHint } from '../harness/useStallHint.ts';
import {
  CLUE_IDS,
  minCluesFor,
  VERDICTS,
  verdictOf,
  type CardId,
  type ClueId,
  type IsItRealLevel,
  type Verdict,
} from './level.ts';
import { strings } from './strings.ts';
import '../harness/screenLesson.css';
import './isItReal.css';

const TRIES_BEFORE_HINT = 2;
export const NEXT_PAUSE_MS = 2000;

const CARD_ART: Readonly<Record<CardId, string>> = {
  'giant-fox': giantFoxArt,
  'flying-turtle': flyingTurtleArt,
  'purple-penguin': purplePenguinArt,
  'rainbow-arc': rainbowArcArt,
  'owl-head-turn': owlHeadTurnArt,
  'floating-iceberg': floatingIcebergArt,
  'meadow-glow': meadowGlowArt,
  'double-tree': doubleTreeArt,
  'missing-park-duck': missingParkDuckArt,
  'park-closed-rumor': parkClosedRumorArt,
  'glowing-ocean-waves': glowingOceanWavesArt,
  'pink-lake-edited': pinkLakeEditedArt,
  'rare-white-squirrel': rareWhiteSquirrelArt,
};

function cardText(cardId: CardId, part: 'claim' | ClueId): SpokenHandle {
  const table: Readonly<Record<string, SpokenHandle | StringHandle>> = strings;
  const found = table[`${cardId}-${part}`];
  return found !== undefined && found.kind === 'spoken' ? found : strings.instruction;
}

function cardWhy(cardId: CardId): SpokenHandle {
  const table: Readonly<Record<string, SpokenHandle | StringHandle>> = strings;
  const specific = table[`${cardId}-why`];
  if (specific !== undefined && specific.kind === 'spoken') return specific;
  return VERDICT_META[verdictOf(cardId)].why;
}

function cardAlt(cardId: CardId): StringHandle {
  const table: Readonly<Record<string, StringHandle>> = strings;
  return table[`${cardId}-alt`] ?? strings.windowTitle;
}

const CLUE_LABELS: Readonly<Record<ClueId, SpokenHandle>> = {
  sender: strings.clueSender,
  elsewhere: strings.clueElsewhere,
  grownup: strings.clueGrownUp,
};

const VERDICT_META: Readonly<Record<Verdict, { label: SpokenHandle; why: SpokenHandle }>> = {
  real: { label: strings.real, why: strings.whyReal },
  'made-up': { label: strings.madeUp, why: strings.whyMadeUp },
  'not-sure': { label: strings.notSure, why: strings.whyNotSure },
};

/**
 * Teaches checking a picture with outside clues (who sent it, other places, and a grown-up)
 * rather than guessing from pixels or odd details. "Not sure yet" is right when clues do not
 * settle it.
 */
export default function IsItRealActivity({ level, band, kit }: ActivityProps<IsItRealLevel>) {
  const [index, setIndex] = useState(0);
  const [opened, setOpened] = useState<readonly ClueId[]>([]);
  const [busy, setBusy] = useState(false);
  const [lit, setLit] = useState<Verdict | 'clues' | null>(null);
  const tries = useRef(0);
  const cardId = level.cards[index];

  useEffect(() => {
    if (cardId === undefined) return;
    kit.setInstruction(index === 0 ? [strings.instruction, cardText(cardId, 'claim')] : cardText(cardId, 'claim'), {
      shown: strings.instruction,
    });
  }, [cardId, index, kit]);

  function point(): void {
    if (cardId === undefined || lit !== null) return;
    const needed = minCluesFor(cardId);
    if (opened.length < needed) {
      setLit('clues');
      kit.hint(needed > 1 && opened.length > 0 ? strings.checkTwoClues : strings.checkClueFirst);
      return;
    }
    setLit(verdictOf(cardId));
    kit.hint(feedback.hereItIs);
  }

  useStallHint(kit, !busy ? index : null, point);

  const talkative = isTalkative(band);
  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

  function openClue(clue: ClueId): void {
    if (busy || cardId === undefined) return;
    if (!opened.includes(clue)) setOpened((current) => [...current, clue]);
    if (lit === 'clues') setLit(null);
    void kit.speak(cardText(cardId, clue));
  }

  function choose(verdict: Verdict, button: HTMLElement): void {
    if (busy || cardId === undefined) return;
    const needed = minCluesFor(cardId);
    if (opened.length < needed) {
      // Gently ask to check clues (at least two when clues conflict) with no mistake counted.
      setLit('clues');
      void kit.speak(needed > 1 && opened.length > 0 ? strings.checkTwoClues : strings.checkClueFirst);
      return;
    }
    const expected = verdictOf(cardId);
    const explanation = cardWhy(cardId);
    if (verdict !== expected) {
      kit.feedback.wrong({ at: button, say: explanation });
      tries.current += 1;
      if (tries.current === TRIES_BEFORE_HINT) point();
      return;
    }
    setBusy(true);
    setLit(null);
    const lastCard = index + 1 === level.cards.length;
    const spoken = lastCard ? feedback.youDidIt : explanation;
    kit.feedback.correct({ at: button });
    kit.setInstruction(spoken, { speak: false });
    afterSpeech(kit, spoken, NEXT_PAUSE_MS, () => {
      if (lastCard) {
        kit.roundComplete();
        return;
      }
      tries.current = 0;
      setOpened([]);
      setBusy(false);
      setIndex(index + 1);
    });
  }

  if (cardId === undefined) return null;

  return (
    <div className='sl-stage iir-stage' data-card={cardId} data-resting={busy}>
      <section className='sl-window iir-window' aria-label={t(strings.windowTitle)}>
        <div className='sl-title-bar'>
          <span>{t(strings.windowTitle)}</span>
        </div>
        <div className='sl-body iir-layout'>
          <figure className='iir-picture-wrap'>
            <img className='iir-picture' src={CARD_ART[cardId]} alt={t(cardAlt(cardId))} />
            <figcaption className='iir-claim'>
              <button
                type='button'
                className='iir-claim-button'
                onClick={() => void kit.speak(cardText(cardId, 'claim'))}
              >
                {t(cardText(cardId, 'claim'))}
              </button>
            </figcaption>
          </figure>

          <div className='iir-side'>
            <div className='iir-clues' data-highlight={lit === 'clues'}>
              {CLUE_IDS.map((clue) => {
                const isOpen = opened.includes(clue);
                return (
                  <div key={clue} className='iir-clue-row'>
                    <button
                      type='button'
                      className='sl-button iir-clue-button'
                      data-clue={clue}
                      aria-expanded={isOpen}
                      {...sayName(CLUE_LABELS[clue])}
                      onClick={() => openClue(clue)}
                    >
                      {t(CLUE_LABELS[clue])}
                    </button>
                    {isOpen && (
                      <p className='iir-clue-text' data-clue-text={clue}>
                        {t(cardText(cardId, clue))}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className='iir-choices'>
            {VERDICTS.map((verdict) => (
              <button
                key={verdict}
                type='button'
                className='sl-button iir-choice'
                data-verdict={verdict}
                data-highlight={lit === verdict}
                {...sayName(VERDICT_META[verdict].label)}
                onClick={(event) => choose(verdict, event.currentTarget)}
              >
                {t(VERDICT_META[verdict].label)}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
