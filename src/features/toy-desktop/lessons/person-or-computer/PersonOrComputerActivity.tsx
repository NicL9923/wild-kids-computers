import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { GrownUpIcon } from '../harness/SafetyIcons.tsx';
import { useStallHint } from '../harness/useStallHint.ts';
import {
  CHAT_CHOICES,
  CHAT_LINES,
  isChatLineSafe,
  type ChatChoice,
  type ChatLineId,
  type PersonOrComputerLevel,
} from './level.ts';
import { strings } from './strings.ts';
import '../harness/screenLesson.css';
import './personOrComputer.css';

const TRIES_BEFORE_HINT = 2;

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
  'person-dad': strings.personDad,
  'person-grandma': strings.personGrandma,
  'person-teacher': strings.personTeacher,
  'person-coach': strings.personCoach,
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

const CHOICE_META: Readonly<Record<ChatChoice, { label: SpokenHandle; why: SpokenHandle }>> = {
  person: { label: strings.person, why: strings.whyPerson },
  computer: { label: strings.computer, why: strings.whyComputer },
  'cant-tell': { label: strings.cantTell, why: strings.whyCantTell },
  show: { label: strings.showGrownUp, why: strings.whyShow },
};

const UNKNOWN_MARK = '?';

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
 * Toy chat window with written replies only (no text input, no real AI). Messages arrive one at a
 * time; the child picks Person, Computer, Can't tell, or Show a grown-up. Showing a grown-up is
 * always safe. Confident wrong facts trigger a "Check it" correction card.
 */
export default function PersonOrComputerActivity({ level, band, kit }: ActivityProps<PersonOrComputerLevel>) {
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState<{ kind: 'fact' | 'show' | 'done'; text: SpokenHandle; fact?: SpokenHandle } | null>(
    null,
  );
  const [lit, setLit] = useState<ChatChoice | null>(null);
  const tries = useRef(0);

  const lineId = level.lines[index];
  const line = CHAT_LINES.find((each) => each.id === lineId);
  const talkative = band !== 'band-9-12';

  useEffect(() => {
    if (lineId === undefined) return;
    kit.setInstruction(index === 0 ? [strings.instruction, LINE_TEXT[lineId]] : LINE_TEXT[lineId], {
      shown: strings.instruction,
    });
  }, [lineId, index, kit]);

  function point(): void {
    if (lit !== null || line === undefined) return;
    setLit(line.kind);
    kit.hint(feedback.hereItIs);
  }

  useStallHint(kit, note !== null ? null : index, point);

  if (line === undefined) return null;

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
    if (note !== null || line === undefined) return;
    if (!isChatLineSafe(line.id, choice)) {
      kit.feedback.wrong({ at: button, say: CHOICE_META[line.kind].why });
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

    kit.feedback.correct({ at: button, say: CHOICE_META[line.kind].why });
    setNote({ kind: 'done', text: CHOICE_META[line.kind].why });
  }

  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

  return (
    <div className='sl-stage'>
      <section className='sl-window poc-window' aria-label={t(strings.windowTitle)}>
        <div className='sl-title-bar'>
          <span>{t(strings.windowTitle)}</span>
          <span className='poc-pretend-tag'>{t(strings.pretendNotice)}</span>
        </div>
        <div className='sl-body poc-body'>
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
              {...sayName(CHOICE_META[choice].label)}
              onClick={(event) => pick(choice, event.currentTarget)}
            >
              <ChoiceArt choice={choice} />
              <span>{t(CHOICE_META[choice].label)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
