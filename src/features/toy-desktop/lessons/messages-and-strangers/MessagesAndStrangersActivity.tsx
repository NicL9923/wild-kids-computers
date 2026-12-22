import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { useStallHint } from '../harness/useStallHint.ts';
import { CHOICES, isSafe, MESSAGES, type Choice, type MessageId, type MessagesLevel } from './level.ts';
import { strings } from './strings.ts';
import '../harness/screenLesson.css';
import './messagesAndStrangers.css';

/** Unsafe choices for one message before a safe one lights up. */
const TRIES_BEFORE_HINT = 2;

/** The pause between messages, long enough to hear the grown-up's thanks. */
export const NEXT_PAUSE_MS = 2500;

const WORDS: Readonly<Record<MessageId, SpokenHandle>> = {
  'grandma-park': strings.grandmaPark,
  'dad-dinner': strings.dadDinner,
  'aunt-drawing': strings.auntDrawing,
  'friend-ball': strings.friendBall,
  'shoes-ad': strings.shoesAd,
  'stickers-ad': strings.stickersAd,
  'ask-photo': strings.askPhoto,
  'ask-address': strings.askAddress,
  'ask-meet': strings.askMeet,
  unkind: strings.unkind,
};

/** Stands in for the picture of a sender the child does not know. */
const UNKNOWN_MARK = '?';

const BUTTONS: Readonly<Record<Choice, { name: SpokenHandle; emoji: EmojiId; why: SpokenHandle }>> = {
  answer: { name: strings.answer, emoji: 'pencil', why: strings.knowThem },
  leave: { name: strings.leaveIt, emoji: 'door', why: strings.dontKnowThem },
  show: { name: strings.showGrownUp, emoji: 'person', why: strings.showThis },
};

/**
 * Messages arrive one at a time. The child answers people they know, leaves a stranger's
 * advertisement, and shows a grown-up anything that asks about them, asks to meet, or is unkind.
 * Showing a grown-up is never a mistake for a message from a stranger.
 */
export default function MessagesAndStrangersActivity({ level, band, kit }: ActivityProps<MessagesLevel>) {
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [lit, setLit] = useState<Choice | null>(null);
  const tries = useRef(0);
  const id = level.messages[index];
  const message = MESSAGES.find((each) => each.id === id);

  // The replay control says the message again, the first time after what to do. The message is
  // already on screen, so the words above it stay short.
  useEffect(() => {
    if (id === undefined) return;
    kit.setInstruction(index === 0 ? [strings.instruction, WORDS[id]] : WORDS[id], { shown: strings.instruction });
  }, [id, index, kit]);

  function point(): void {
    if (lit !== null || message === undefined) return;
    // A message's own kind is always a safe choice for it.
    setLit(message.kind);
    kit.hint(feedback.hereItIs);
  }

  useStallHint(kit, done ? null : index, point);

  const talkative = band !== 'band-9-12';
  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

  if (message === undefined) return null;

  function choose(choice: Choice, button: HTMLElement): void {
    if (done || message === undefined) return;
    if (!isSafe(message.id, choice)) {
      kit.feedback.wrong({ at: button, say: BUTTONS[message.kind].why });
      tries.current += 1;
      if (tries.current === TRIES_BEFORE_HINT) point();
      return;
    }
    setDone(true);
    setLit(null);
    const last = index + 1 === level.messages.length;
    const praise = last ? feedback.youDidIt : choice === 'show' ? strings.thanks : null;
    kit.feedback.correct(praise === null ? { at: button } : { at: button, say: praise });
    kit.scope.setTimeout(() => {
      if (last) {
        kit.roundComplete();
        return;
      }
      tries.current = 0;
      setDone(false);
      setIndex(index + 1);
    }, NEXT_PAUSE_MS);
  }

  return (
    <div className='sl-stage'>
      <section className='sl-window' aria-label={t(strings.messages)}>
        <div className='sl-title-bar'>
          <span>{t(strings.messages)}</span>
        </div>
        <div className='sl-body'>
          <button
            type='button'
            className='sl-words'
            data-message={message.id}
            onClick={() => void kit.speak(WORDS[message.id])}
          >
            {message.sender === null ? (
              <span className='sl-picture ms-unknown' aria-hidden='true'>
                {UNKNOWN_MARK}
              </span>
            ) : (
              <Emoji id={message.sender} decorative className='sl-picture' />
            )}
            <span>{t(WORDS[message.id])}</span>
          </button>
        </div>
      </section>
      <div className='ms-choices'>
        {CHOICES.map((choice) => (
          <button
            key={choice}
            type='button'
            className='sl-button'
            data-choice={choice}
            data-highlight={lit === choice}
            {...sayName(BUTTONS[choice].name)}
            onClick={(event) => choose(choice, event.currentTarget)}
          >
            <Emoji id={BUTTONS[choice].emoji} decorative className='sl-button-picture' />
            {t(BUTTONS[choice].name)}
          </button>
        ))}
      </div>
    </div>
  );
}
