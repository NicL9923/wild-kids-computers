import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { isBandAtLeast } from '../../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { afterSpeech } from '../harness/afterSpeech.ts';
import { GrownUpIcon, LeaveIcon } from '../harness/SafetyIcons.tsx';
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
  'teacher-library': strings.teacherLibrary,
  'dad-library': strings.dadLibrary,
  'grandpa-cookies': strings.grandpaCookies,
  'maya-painting': strings.mayaPainting,
  'shoes-ad': strings.shoesAd,
  'stickers-ad': strings.stickersAd,
  'puzzle-ad': strings.puzzleAd,
  'backpack-ad': strings.backpackAd,
  'coloring-ad': strings.coloringAd,
  'toy-ad': strings.toyAd,
  'ask-photo': strings.askPhoto,
  'ask-address': strings.askAddress,
  'ask-meet': strings.askMeet,
  unkind: strings.unkind,
  'sam-password': strings.samPassword,
  'grandma-secret-number': strings.grandmaSecretNumber,
  'game-friend-code': strings.gameFriendCode,
  'sam-unkind': strings.samUnkind,
  'aunt-outside': strings.auntOutside,
  'mia-house-photo': strings.miaHousePhoto,
};

/** Stands in for the picture of a sender the child does not know. */
const UNKNOWN_MARK = '?';

const BUTTONS: Readonly<Record<Choice, { name: SpokenHandle; emoji: EmojiId | null }>> = {
  answer: { name: strings.answer, emoji: 'pencil' },
  leave: { name: strings.leaveIt, emoji: null },
  show: { name: strings.showGrownUp, emoji: null },
};

function isKnownRisk(message: (typeof MESSAGES)[number]): boolean {
  return 'knownRisk' in message && message.knownRisk;
}

function whyUnsafe(message: (typeof MESSAGES)[number]): SpokenHandle {
  if (message.kind === 'leave') return strings.dontKnowThem;
  return isKnownRisk(message) ? strings.showKnownRisk : strings.showThis;
}

function ChoicePicture({ choice }: { readonly choice: Choice }) {
  if (choice === 'show') return <GrownUpIcon className='sl-button-picture' />;
  if (choice === 'leave') return <LeaveIcon className='sl-button-picture' />;
  return <Emoji id='pencil' decorative className='sl-button-picture' />;
}

/**
 * Messages arrive one at a time. Not answering is never wrong, and showing a grown-up is never
 * wrong. Ordinary messages can be answered, left alone, or shown; stranger ads can be left alone
 * or shown; unexpected, secret, or unkind messages (even from known names) go to a grown-up.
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

  const talkative = !isBandAtLeast(band, 'band-9-12');
  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

  if (message === undefined) return null;

  function choose(choice: Choice, button: HTMLElement): void {
    if (done || message === undefined) return;
    if (!isSafe(message.id, choice)) {
      // Leaving a risky message alone is a good first step: praise it and point to Show a grown-up,
      // with no mistake counted.
      if (choice === 'leave' && message.kind === 'show') {
        setLit('show');
        const prompt = isKnownRisk(message) ? strings.goodLeaveNowShowKnown : strings.goodLeaveNowShow;
        kit.setInstruction(prompt, { shown: prompt });
        return;
      }
      kit.feedback.wrong({ at: button, say: whyUnsafe(message) });
      tries.current += 1;
      if (tries.current === TRIES_BEFORE_HINT) point();
      return;
    }
    setDone(true);
    setLit(null);
    const last = index + 1 === level.messages.length;
    const praise = last
      ? feedback.youDidIt
      : choice === 'show'
        ? message.kind === 'answer'
          ? strings.thanksKnown
          : strings.thanks
        : message.kind === 'answer'
          ? choice === 'leave'
            ? strings.okLeave
            : strings.ordinaryAnswer
          : null;
    kit.feedback.correct({ at: button });
    if (praise !== null) kit.setInstruction(praise, { speak: false });
    afterSpeech(kit, praise, NEXT_PAUSE_MS, () => {
      if (last) {
        kit.roundComplete();
        return;
      }
      tries.current = 0;
      setDone(false);
      setIndex(index + 1);
    });
  }

  return (
    <div className='sl-stage' data-resting={done}>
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
            <ChoicePicture choice={choice} />
            {t(BUTTONS[choice].name)}
          </button>
        ))}
      </div>
    </div>
  );
}
