import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { GrownUpIcon } from '../harness/SafetyIcons.tsx';
import { useStallHint } from '../harness/useStallHint.ts';
import {
  CHAT_CHOICES,
  findChatLine,
  isChatLineSafe,
  type ChatChoice,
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

const CHOICE_LABELS: Readonly<Record<ChatChoice, SpokenHandle>> = {
  person: strings.person,
  computer: strings.computer,
  'cant-tell': strings.cantTell,
  show: strings.showGrownUp,
};

function clueLine(clue: ChatClue | null): SpokenHandle | null {
  if (clue === null) return null;
  if (clue.kind === 'person-seen') return SEEN_CLUE[clue.person];
  if (clue.kind === 'chat-program') return strings.clueChatProgram;
  return null;
}

function explanationFor(lineId: ChatLineId): SpokenHandle {
  const line = findChatLine(lineId);
  if (line.kind === 'person' && line.clue?.kind === 'person-seen') return SEEN_WHY[line.clue.person];
  if (line.kind === 'cant-tell' && line.claimsName !== null) return CLAIM_WHY[line.claimsName];
  if (line.kind === 'computer') return strings.whyComputer;
  if (line.kind === 'show') return strings.whyShow;
  return strings.whyCantTell;
}

function ChoiceArt({ choice }: { readonly choice: ChatChoice }) {
  if (choice === 'show') return <GrownUpIcon className='sl-button-picture' />;
  if (choice === 'person') return <Emoji id='person' decorative className='sl-button-picture' />;
  if (choice === 'computer') return <Emoji id='laptop' decorative className='sl-button-picture' />;
  return (
    <span className='sl-button-picture poc-unknown' aria-hidden='true'>
      {UNKNOWN_MARK}
    </span>
  );
}

/**
 * Toy message screen with written replies only (no text input, no real AI). Person answers always
 * show a picture and spoken clue outside the words; Computer answers sit in a marked chat program
 * window or plainly say they are a program; name-only claims have no clue and answer Can't tell.
 */
export default function PersonOrComputerActivity({ level, band, kit }: ActivityProps<PersonOrComputerLevel>) {
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState<{ kind: 'fact' | 'show' | 'done'; text: SpokenHandle; fact?: SpokenHandle } | null>(
    null,
  );
  const [lit, setLit] = useState<ChatChoice | null>(null);
  const tries = useRef(0);

  const lineId = level.lines[index];
  const line = lineId === undefined ? null : findChatLine(lineId);
  const talkative = band !== 'band-9-12';
  const outsideClue = line === null ? null : clueLine(line.clue);
  const isChatProgram = line?.clue?.kind === 'chat-program';

  useEffect(() => {
    if (line === null) return;
    const spokenParts: SpokenHandle[] = index === 0 ? [strings.instruction] : [];
    if (outsideClue !== null) spokenParts.push(outsideClue);
    spokenParts.push(LINE_TEXT[line.id]);
    kit.setInstruction(spokenParts, { shown: strings.instruction });
  }, [line, outsideClue, index, kit]);

  function point(): void {
    if (lit !== null || line === null) return;
    setLit(line.kind);
    kit.hint(feedback.hereItIs);
  }

  useStallHint(kit, note !== null ? null : index, point);

  if (line === null) return null;

  const isLast = index + 1 === level.lines.length;

  function advance(): void {
    tries.current = 0;
    setLit(null);
    setNote(null);
    if (isLast) {
      kit.roundComplete();
      return;
    }
    setIndex((current) => current + 1);
  }

  function pick(choice: ChatChoice, button: HTMLElement): void {
    if (note !== null || line === null) return;
    const why = explanationFor(line.id);
    if (!isChatLineSafe(line.id, choice)) {
      kit.feedback.wrong({ at: button, say: why });
      tries.current += 1;
      if (tries.current === TRIES_BEFORE_HINT) point();
      return;
    }

    setLit(null);
    const factFix = FACT_FIX[line.id];
    if (factFix !== undefined) {
      kit.feedback.correct({ at: button });
      void kit.speakSequence([strings.wrongFactLead, factFix]);
      setNote({ kind: 'fact', text: strings.wrongFactLead, fact: factFix });
      return;
    }

    if (choice === 'show') {
      const text = line.kind === 'show' ? strings.thanksShow : strings.thanksShowOther;
      kit.feedback.correct({ at: button, say: text });
      setNote({ kind: 'show', text });
      return;
    }

    kit.feedback.correct({ at: button, say: why });
    setNote({ kind: 'done', text: why });
  }

  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

  return (
    <div className='sl-stage'>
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
          {line.clue?.kind === 'person-seen' && outsideClue !== null && (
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
          {isChatProgram && outsideClue !== null && (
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

          <div className='poc-history'>
            <button
              type='button'
              className='poc-bubble'
              data-line={line.id}
              onClick={() => void kit.speak(LINE_TEXT[line.id])}
            >
              <span>{t(LINE_TEXT[line.id])}</span>
            </button>
          </div>

          {note !== null && (
            <output className='poc-check-card' data-note-kind={note.kind}>
              {note.kind === 'fact' && (
                <div className='poc-check-head'>
                  <Emoji id='magnifying-glass' decorative className='poc-check-icon' />
                  <span>{t(strings.checkItLabel)}</span>
                </div>
              )}
              <span>{t(note.text)}</span>
              {note.fact !== undefined && <span className='poc-check-fact'>{t(note.fact)}</span>}
            </output>
          )}
        </div>
      </section>

      {note !== null ? (
        <div className='poc-next-row'>
          <button type='button' className='sl-button poc-next-btn' data-action='next' onClick={advance}>
            {t(strings.nextButton)}
          </button>
        </div>
      ) : (
        <div className='poc-choices'>
          {CHAT_CHOICES.map((choice) => (
            <button
              key={choice}
              type='button'
              className='sl-button'
              data-choice={choice}
              data-highlight={lit === choice}
              {...sayName(CHOICE_LABELS[choice])}
              onClick={(event) => pick(choice, event.currentTarget)}
            >
              <ChoiceArt choice={choice} />
              <span>{t(CHOICE_LABELS[choice])}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
