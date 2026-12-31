import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { isBandAtLeast } from '../../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { LOCALE_TAGS } from '../../../../core/strings/locale.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { GrownUpIcon } from '../harness/SafetyIcons.tsx';
import { useStallHint } from '../harness/useStallHint.ts';
import {
  ACTION_CHOICES,
  AUTHOR_CHOICES,
  findChatLine,
  isActionChoiceSafe,
  isAuthorChoiceRight,
  type ActionChoice,
  type AuthorChoice,
  type ChatClue,
  type ChatLineId,
  type PersonOrComputerLevel,
  type SenderName,
} from './level.ts';
import { strings } from './strings.ts';
import '../harness/screenLesson.css';
import './personOrComputer.css';

const TRIES_BEFORE_HINT = 2;
const UNKNOWN_MARK = '?';

type Phase = 'author' | 'action' | 'fact' | 'done';

const LINE_TEXT: Readonly<Record<ChatLineId, SpokenHandle>> = {
  'bot-not-person': strings.botNotPerson,
  'bot-no-feelings': strings.botNoFeelings,
  'bot-makes-mistakes': strings.botMakesMistakes,
  'bot-spider': strings.botSpider,
  'bot-whale': strings.botWhale,
  'bot-penguin': strings.botPenguin,
  'bot-planets': strings.botPlanets,
  'bot-moon': strings.botMoon,
  'bot-octopus': strings.botOctopus,
  'person-dad-seen': strings.msgDad,
  'person-grandma-seen': strings.msgGrandma,
  'person-teacher-seen': strings.msgTeacher,
  'person-mom-seen': strings.msgMom,
  'claim-dad': strings.msgDad,
  'claim-grandma': strings.msgGrandma,
  'claim-teacher': strings.msgTeacher,
  'claim-mom': strings.msgMom,
  'unclear-hello': strings.unclearHello,
  'unclear-weather': strings.unclearWeather,
  'unclear-ideas': strings.unclearIdeas,
  'unclear-thanks': strings.unclearThanks,
  'show-secrets': strings.showSecrets,
  'show-school': strings.showSchool,
  'show-password': strings.showPassword,
};

const FACT_FIX: Partial<Readonly<Record<ChatLineId, SpokenHandle>>> = {
  'bot-spider': strings.fixSpider,
  'bot-whale': strings.fixWhale,
  'bot-penguin': strings.fixPenguin,
  'bot-planets': strings.fixPlanets,
  'bot-moon': strings.fixMoon,
  'bot-octopus': strings.fixOctopus,
};

const SEEN_CLUE: Readonly<Record<SenderName, SpokenHandle>> = {
  dad: strings.clueDadSeen,
  grandma: strings.clueGrandmaSeen,
  teacher: strings.clueTeacherSeen,
  mom: strings.clueMomSeen,
};

const SEEN_WHY: Readonly<Record<SenderName, SpokenHandle>> = {
  dad: strings.whyDadSeen,
  grandma: strings.whyGrandmaSeen,
  teacher: strings.whyTeacherSeen,
  mom: strings.whyMomSeen,
};

const CLAIM_WHY: Readonly<Record<SenderName, SpokenHandle>> = {
  dad: strings.whyClaimDad,
  grandma: strings.whyClaimGrandma,
  teacher: strings.whyClaimTeacher,
  mom: strings.whyClaimMom,
};

const AUTHOR_LABELS: Readonly<Record<AuthorChoice, SpokenHandle>> = {
  person: strings.person,
  computer: strings.computer,
  'cant-tell': strings.cantTell,
};

const ACTION_LABELS: Readonly<Record<ActionChoice, SpokenHandle>> = {
  show: strings.showGrownUp,
  'dont-answer': strings.dontAnswer,
  answer: strings.answerIt,
};

function clueLine(clue: ChatClue | null): SpokenHandle | null {
  if (clue === null) return null;
  if (clue.kind === 'person-seen') return SEEN_CLUE[clue.person];
  return strings.clueChatProgram;
}

function explanationFor(lineId: ChatLineId): SpokenHandle {
  const line = findChatLine(lineId);
  if (line.author === 'person' && line.clue?.kind === 'person-seen') return SEEN_WHY[line.clue.person];
  if (line.author === 'cant-tell' && line.claimsName !== null) return CLAIM_WHY[line.claimsName];
  if (line.author === 'computer') return strings.whyComputer;
  return strings.whyCantTell;
}

function AuthorArt({ choice }: { readonly choice: AuthorChoice }) {
  if (choice === 'person') return <Emoji id='person' decorative className='sl-button-picture' />;
  if (choice === 'computer') return <Emoji id='laptop' decorative className='sl-button-picture' />;
  return (
    <span className='sl-button-picture poc-unknown' aria-hidden='true'>
      {UNKNOWN_MARK}
    </span>
  );
}

function ActionArt({ choice }: { readonly choice: ActionChoice }) {
  if (choice === 'show') return <GrownUpIcon className='sl-button-picture' />;
  return <Emoji id={choice === 'dont-answer' ? 'stop-sign' : 'pencil'} decorative className='sl-button-picture' />;
}

/**
 * Toy message screen with written replies only (no text input, no real AI). One screen asks one
 * question: first who wrote the message (graded on author only, with Show a grown-up always
 * available and always safe without answering for the child), then for private requests a second
 * visible, spoken question on what to do. Every Person or Computer answer shows an outside clue.
 */
export default function PersonOrComputerActivity({ level, band, kit }: ActivityProps<PersonOrComputerLevel>) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('author');
  const [doneText, setDoneText] = useState<SpokenHandle | null>(null);
  const [grownUpNote, setGrownUpNote] = useState<SpokenHandle | null>(null);
  const [litAuthor, setLitAuthor] = useState<AuthorChoice | null>(null);
  const [litAction, setLitAction] = useState<ActionChoice | null>(null);
  const tries = useRef(0);
  const checkCardRef = useRef<HTMLOutputElement | null>(null);

  const lineId = level.lines[index];
  const line = lineId === undefined ? null : findChatLine(lineId);
  const talkative = !isBandAtLeast(band, 'band-9-12');
  const outsideClue = line === null ? null : clueLine(line.clue);
  const isChatProgram = line?.clue?.kind === 'chat-program';
  const factFix = line === null ? undefined : FACT_FIX[line.id];

  useEffect(() => {
    if (line === null) return;
    if (phase === 'author') {
      const spokenParts: SpokenHandle[] = index === 0 ? [strings.instruction] : [];
      if (outsideClue !== null) spokenParts.push(outsideClue);
      spokenParts.push(LINE_TEXT[line.id]);
      kit.setInstruction(spokenParts, { shown: strings.instruction });
      return;
    }
    if (phase === 'action') {
      kit.setInstruction(strings.actionInstruction);
      return;
    }
    if (phase === 'fact' && factFix !== undefined) {
      kit.setInstruction([strings.wrongFactLead, factFix], { shown: strings.wrongFactLead });
      checkCardRef.current?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [line, outsideClue, index, phase, factFix, kit]);

  function point(): void {
    if (line === null) return;
    if (phase === 'author' && litAuthor === null) {
      setLitAuthor(line.author);
      kit.hint(feedback.hereItIs);
    } else if (phase === 'action' && litAction === null) {
      setLitAction('show');
      kit.hint(feedback.hereItIs);
    }
  }

  useStallHint(kit, phase === 'author' || phase === 'action' ? `${String(index)}-${phase}` : null, point);

  if (line === null) return null;

  const isLast = index + 1 === level.lines.length;

  function advance(): void {
    tries.current = 0;
    setLitAuthor(null);
    setLitAction(null);
    setGrownUpNote(null);
    setDoneText(null);
    setPhase('author');
    if (isLast) {
      kit.roundComplete();
      return;
    }
    setIndex((current) => current + 1);
  }

  function showGrownUpAuthor(button: HTMLElement): void {
    if (phase !== 'author' || line === null) return;
    const reply = line.asksPrivate ? strings.thanksShow : strings.thanksShowOther;
    kit.feedback.correct({ at: button });
    void kit.speakSequence([reply, strings.stillPickAuthor]);
    setGrownUpNote(reply);
  }

  function pickAuthor(choice: AuthorChoice, button: HTMLElement): void {
    if (phase !== 'author' || line === null) return;
    const why = explanationFor(line.id);
    if (!isAuthorChoiceRight(line.id, choice)) {
      kit.feedback.wrong({ at: button, say: why });
      tries.current += 1;
      if (tries.current === TRIES_BEFORE_HINT) point();
      return;
    }

    tries.current = 0;
    setLitAuthor(null);
    setGrownUpNote(null);

    if (factFix !== undefined) {
      kit.feedback.correct({ at: button });
      setPhase('fact');
      return;
    }

    if (line.asksPrivate) {
      kit.feedback.correct({ at: button });
      setPhase('action');
      return;
    }

    kit.feedback.correct({ at: button, say: why });
    kit.setInstruction(why, { speak: false });
    setDoneText(why);
    setPhase('done');
  }

  function pickAction(choice: ActionChoice, button: HTMLElement): void {
    if (phase !== 'action' || line === null) return;
    if (!isActionChoiceSafe(choice)) {
      kit.feedback.wrong({ at: button, say: strings.whyAnswerUnsafe });
      tries.current += 1;
      if (tries.current === TRIES_BEFORE_HINT) point();
      return;
    }

    setLitAction(null);
    const reply = choice === 'show' ? strings.thanksShow : strings.thanksDontAnswer;
    kit.feedback.correct({ at: button, say: reply });
    kit.setInstruction(reply, { speak: false });
    setDoneText(reply);
    setPhase('done');
  }

  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

  return (
    <div className='sl-stage poc-stage'>
      <section
        className='sl-window poc-window'
        data-window-kind={isChatProgram ? 'chat-program' : 'message'}
        aria-label={t(isChatProgram ? strings.chatProgramTitle : strings.windowTitle)}
      >
        <div className='sl-title-bar poc-title-bar'>
          <span className='poc-title-group'>
            {isChatProgram && <Emoji id='laptop' decorative className='poc-title-icon' />}
            <span>{t(isChatProgram ? strings.chatProgramTitle : strings.windowTitle)}</span>
          </span>
          <span className='poc-pretend-tag'>{t(strings.pretendNotice)}</span>
        </div>
        <div className='sl-body poc-body'>
          {phase === 'fact' && factFix !== undefined && (
            <output ref={checkCardRef} className='poc-check-card' data-note-kind='fact'>
              <div className='poc-check-head'>
                <Emoji id='magnifying-glass' decorative className='poc-check-icon' />
                <span>{t(strings.checkItLabel)}</span>
              </div>
              <span>{t(strings.wrongFactLead)}</span>
              <span className='poc-check-fact'>{t(factFix)}</span>
            </output>
          )}

          {phase === 'author' && line.clue?.kind === 'person-seen' && outsideClue !== null && (
            <button
              type='button'
              className='poc-clue'
              data-clue='person-seen'
              onClick={() => void kit.speak(outsideClue)}
            >
              <Emoji id={line.clue.emoji} decorative className='poc-clue-icon' />
              <span>{t(outsideClue)}</span>
            </button>
          )}
          {phase === 'author' && isChatProgram && outsideClue !== null && (
            <button
              type='button'
              className='poc-clue'
              data-clue='chat-program'
              onClick={() => void kit.speak(outsideClue)}
            >
              <Emoji id='laptop' decorative className='poc-clue-icon' />
              <span>{t(outsideClue)}</span>
            </button>
          )}

          {phase === 'action' &&
            (() => {
              const actionLine = kit.resolveLine?.([strings.actionInstruction]);
              return (
                <div
                  className='poc-action-prompt'
                  data-testid='poc-action-prompt'
                  lang={actionLine === undefined ? undefined : LOCALE_TAGS[actionLine.locale]}
                >
                  {actionLine === undefined ? t(strings.actionInstruction) : actionLine.text}
                </div>
              );
            })()}

          <div className='poc-history'>
            <button
              type='button'
              className={phase === 'fact' ? 'poc-bubble poc-bubble--compact' : 'poc-bubble'}
              data-line={line.id}
              onClick={() => void kit.speak(phase === 'fact' && factFix !== undefined ? factFix : LINE_TEXT[line.id])}
            >
              <span>{t(LINE_TEXT[line.id])}</span>
            </button>
          </div>

          {phase === 'author' && grownUpNote !== null && (
            <output className='poc-check-card poc-grownup-note' data-note-kind='show'>
              <span>{t(grownUpNote)}</span>
              <span className='poc-check-fact'>{t(strings.stillPickAuthor)}</span>
            </output>
          )}

          {phase === 'done' && doneText !== null && (
            <output className='poc-check-card' data-note-kind='done'>
              <span>{t(doneText)}</span>
            </output>
          )}
        </div>
      </section>

      {phase === 'fact' || phase === 'done' ? (
        <div className='poc-next-row'>
          <button type='button' className='sl-button poc-next-btn' data-action='next' onClick={advance}>
            {t(strings.nextButton)}
          </button>
        </div>
      ) : phase === 'action' ? (
        <div className='poc-action-choices'>
          {ACTION_CHOICES.map((choice) => (
            <button
              key={choice}
              type='button'
              className='sl-button'
              data-choice={choice}
              data-highlight={litAction === choice}
              {...sayName(ACTION_LABELS[choice])}
              onClick={(event) => pickAction(choice, event.currentTarget)}
            >
              <ActionArt choice={choice} />
              <span>{t(ACTION_LABELS[choice])}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className='poc-controls'>
          <div className='poc-author-choices'>
            {AUTHOR_CHOICES.map((choice) => (
              <button
                key={choice}
                type='button'
                className='sl-button'
                data-choice={choice}
                data-highlight={litAuthor === choice}
                {...sayName(AUTHOR_LABELS[choice])}
                onClick={(event) => pickAuthor(choice, event.currentTarget)}
              >
                <AuthorArt choice={choice} />
                <span>{t(AUTHOR_LABELS[choice])}</span>
              </button>
            ))}
          </div>
          <div className='poc-safe-row'>
            <button
              type='button'
              className='sl-button poc-safe-btn'
              data-choice='show'
              {...sayName(strings.showGrownUp)}
              onClick={(event) => showGrownUpAuthor(event.currentTarget)}
            >
              <GrownUpIcon className='sl-button-picture' />
              <span>{t(strings.showGrownUp)}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
