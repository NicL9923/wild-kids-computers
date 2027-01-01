import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { afterSpeech } from '../harness/afterSpeech.ts';
import { isTalkative } from '../harness/talkative.ts';
import { useStallHint } from '../harness/useStallHint.ts';
import { CARDS, CHOICES, isSafeChoice, kindOf, type CardId, type Choice, type MineYoursLevel } from './level.ts';
import { strings } from './strings.ts';
import '../harness/screenLesson.css';
import './mineYoursAskFirst.css';

const TRIES_BEFORE_HINT = 2;
export const NEXT_PAUSE_MS = 2200;

const CARD_NAMES: Readonly<Record<CardId, SpokenHandle>> = {
  'fox-painting': strings.foxPainting,
  'kite-drawing': strings.kiteDrawing,
  'rainbow-painting': strings.rainbowPainting,
  'boat-drawing': strings.boatDrawing,
  'sam-drawing': strings.samDrawing,
  'friend-photo': strings.friendPhoto,
  'maya-story': strings.mayaStory,
  'class-photo': strings.classPhoto,
  'house-number-photo': strings.houseNumberPhoto,
  'front-door-photo': strings.frontDoorPhoto,
  'mom-work-card': strings.momWorkCard,
  'brother-notes': strings.brotherNotes,
};

const CHOICE_META: Readonly<Record<Choice, { label: SpokenHandle; why: SpokenHandle }>> = {
  share: { label: strings.share, why: strings.whyShare },
  ask: { label: strings.askFirst, why: strings.whyAsk },
  keep: { label: strings.keep, why: strings.whyKeep },
};

// Use only bundled emoji ids.
function ChoiceEmoji({ choice }: { readonly choice: Choice }) {
  const id = choice === 'share' ? 'envelope' : choice === 'ask' ? 'hand' : 'lock';
  return <Emoji id={id} decorative className='sl-button-picture' />;
}

/**
 * Separate from Secrets stay secret: teaches permission before sharing pictures or work that
 * belong to someone else or show someone else. Ages 9 to 12 end with a two-screen demo showing
 * that deleting your copy leaves the sent copy on the other screen.
 */
export default function MineYoursAskFirstActivity({ level, band, kit }: ActivityProps<MineYoursLevel>) {
  const [phase, setPhase] = useState<'sort' | 'send' | 'delete' | 'done-copy'>('sort');
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [lit, setLit] = useState<Choice | null>(null);
  const tries = useRef(0);
  const cardId = level.cards[index];
  const card = CARDS.find((each) => each.id === cardId);

  useEffect(() => {
    if (phase === 'sort' && cardId !== undefined) {
      kit.setInstruction(index === 0 ? [strings.instruction, CARD_NAMES[cardId]] : CARD_NAMES[cardId], {
        shown: strings.instruction,
      });
    } else if (phase === 'send') {
      kit.setInstruction(strings.sendInstruction);
    } else if (phase === 'delete') {
      kit.setInstruction(strings.deleteInstruction);
    } else if (phase === 'done-copy') {
      kit.setInstruction(strings.copyStays, { speak: false });
    }
  }, [phase, cardId, index, kit]);

  function point(): void {
    if (phase !== 'sort' || lit !== null || card === undefined) return;
    setLit(card.kind);
    kit.hint(feedback.hereItIs);
  }

  useStallHint(kit, phase === 'sort' && !busy ? index : null, point);

  const talkative = isTalkative(band);
  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

  function choose(choice: Choice, button: HTMLElement): void {
    if (busy || card === undefined) return;
    const expected = kindOf(card.id);
    if (!isSafeChoice(card.id, choice)) {
      kit.feedback.wrong({ at: button, say: CHOICE_META[expected].why });
      tries.current += 1;
      if (tries.current === TRIES_BEFORE_HINT) point();
      return;
    }
    setBusy(true);
    setLit(null);
    const lastCard = index + 1 === level.cards.length;
    const cautionSay = choice !== expected ? (choice === 'keep' ? strings.keptSafe : strings.shareOptional) : null;
    const spoken = lastCard && !level.showCopyStep ? (cautionSay ?? feedback.youDidIt) : cautionSay;
    kit.feedback.correct({ at: button });
    if (spoken !== null) kit.setInstruction(spoken, { speak: false });
    afterSpeech(kit, spoken, NEXT_PAUSE_MS, () => {
      if (lastCard) {
        if (level.showCopyStep) {
          setBusy(false);
          setPhase('send');
          return;
        }
        kit.roundComplete();
        return;
      }
      tries.current = 0;
      setBusy(false);
      setIndex(index + 1);
    });
  }

  if (phase !== 'sort') {
    const mineHasCopy = phase === 'send' || phase === 'delete';
    const theirsHasCopy = phase === 'delete' || phase === 'done-copy';
    return (
      <div className='sl-stage mya-copy-stage' data-phase={phase}>
        <div className='mya-screens'>
          <section className='sl-window mya-screen' data-screen='yours' aria-label={t(strings.yourScreen)}>
            <div className='sl-title-bar'>
              <span>{t(strings.yourScreen)}</span>
            </div>
            <div className='sl-body mya-screen-body'>
              {mineHasCopy ? (
                <Emoji id='fox' decorative className='mya-copy-picture' />
              ) : (
                <span className='mya-empty'>{t(strings.emptyScreen)}</span>
              )}
              {phase === 'send' && (
                <button
                  type='button'
                  className='sl-button mya-action'
                  data-copy-action='send'
                  onClick={() => setPhase('delete')}
                >
                  {t(strings.sendCopy)}
                </button>
              )}
              {phase === 'delete' && (
                <button
                  type='button'
                  className='sl-button mya-action'
                  data-copy-action='delete'
                  onClick={(event) => {
                    kit.feedback.correct({ at: event.currentTarget, say: strings.copyStays });
                    setPhase('done-copy');
                  }}
                >
                  {t(strings.deleteMine)}
                </button>
              )}
            </div>
          </section>

          <section className='sl-window mya-screen' data-screen='theirs' aria-label={t(strings.theirScreen)}>
            <div className='sl-title-bar'>
              <span>{t(strings.theirScreen)}</span>
            </div>
            <div className='sl-body mya-screen-body'>
              {theirsHasCopy ? (
                <Emoji id='fox' decorative className='mya-copy-picture' />
              ) : (
                <span className='mya-empty'>{t(strings.emptyScreen)}</span>
              )}
            </div>
          </section>
        </div>

        {phase === 'done-copy' && (
          <button
            type='button'
            className='sl-button mya-action'
            data-copy-action='done'
            onClick={() => {
              kit.feedback.correct({ say: feedback.youDidIt });
              kit.roundComplete();
            }}
          >
            {t(strings.gotIt)}
          </button>
        )}
      </div>
    );
  }

  if (card === undefined) return null;
  return (
    <div className='sl-stage' data-phase='sort' data-resting={busy}>
      <section className='sl-window' aria-label={t(strings.windowTitle)}>
        <div className='sl-title-bar'>
          <span>{t(strings.windowTitle)}</span>
        </div>
        <div className='sl-body'>
          <button
            type='button'
            className='sl-words'
            data-card={card.id}
            onClick={() => void kit.speak(CARD_NAMES[card.id])}
          >
            <Emoji id={card.emoji} decorative className='sl-picture' />
            <span>{t(CARD_NAMES[card.id])}</span>
          </button>
        </div>
      </section>
      <div className='mya-choices'>
        {CHOICES.map((choice) => (
          <button
            key={choice}
            type='button'
            className='sl-button'
            data-choice={choice}
            data-highlight={lit === choice}
            {...sayName(CHOICE_META[choice].label)}
            onClick={(event) => choose(choice, event.currentTarget)}
          >
            <ChoiceEmoji choice={choice} />
            {t(CHOICE_META[choice].label)}
          </button>
        ))}
      </div>
    </div>
  );
}
