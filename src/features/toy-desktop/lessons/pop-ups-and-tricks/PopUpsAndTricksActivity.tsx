import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { useInputKind } from '../../../computer-skills/shared/inputKind.ts';
import { ControlGlyph } from '../../desktop/glyphs.tsx';
import { GrownUpIcon } from '../harness/SafetyIcons.tsx';
import { useStallHint } from '../harness/useStallHint.ts';
import type { PopUpId, PopUpsLevel } from './level.ts';
import { strings } from './strings.ts';
import '../harness/screenLesson.css';
import './popUpsAndTricks.css';

/** Clicks on the trick before the close button lights up. */
const TRIES_BEFORE_HINT = 2;

/** The pause between pop-ups, long enough to hear the grown-up's thanks. */
export const NEXT_PAUSE_MS = 2500;

const TRICKS: Readonly<Record<PopUpId, { words: SpokenHandle; button: SpokenHandle; emoji: EmojiId }>> = {
  'free-tablet': { words: strings.freeTablet, button: strings.getIt, emoji: 'present' },
  'broken-computer': { words: strings.brokenComputer, button: strings.fixIt, emoji: 'computer' },
  'free-game': { words: strings.freeGame, button: strings.playNow, emoji: 'game-controller' },
  'free-puppy': { words: strings.freePuppy, button: strings.yes, emoji: 'dog' },
  'funny-video': { words: strings.funnyVideo, button: strings.watch, emoji: 'happy-face' },
};

/**
 * Pop-ups that try to trick, one at a time. The child closes each with the X, without clicking
 * inside, and tells a grown-up, in either order. Clicking the trick does nothing but say why.
 */
export default function PopUpsAndTricksActivity({ level, band, kit }: ActivityProps<PopUpsLevel>) {
  const { touch } = useInputKind();
  const [index, setIndex] = useState(0);
  const [closed, setClosed] = useState(false);
  const [told, setTold] = useState(false);
  const [lit, setLit] = useState(false);
  const tries = useRef(0);
  const popUp = level.popUps[index];
  const done = closed && told;
  const next = closed ? 'tell' : 'close';

  // The replay control says the pop-up's words, the first time after what to do. They are
  // already on the pop-up, so the words on screen stay short.
  useEffect(() => {
    if (popUp === undefined) return;
    const { words } = TRICKS[popUp];
    kit.setInstruction(index === 0 ? [strings.instruction, words] : words, { shown: strings.instruction });
  }, [popUp, index, kit]);

  function point(): void {
    if (lit) return;
    setLit(true);
    kit.hint(feedback.hereItIs);
  }

  useStallHint(kit, done ? null : `${String(index)}-${next}`, point);

  const talkative = band !== 'band-9-12';
  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

  /** Moves on once this pop-up is both closed and told about. */
  function finish(last: SpokenHandle | null): void {
    if (index + 1 === level.popUps.length) {
      kit.feedback.correct({ say: feedback.youDidIt });
      kit.scope.setTimeout(() => kit.roundComplete(), NEXT_PAUSE_MS);
      return;
    }
    kit.feedback.correct(last === null ? {} : { say: last });
    kit.scope.setTimeout(() => {
      tries.current = 0;
      setClosed(false);
      setTold(false);
      setIndex(index + 1);
    }, NEXT_PAUSE_MS);
  }

  function close(): void {
    setClosed(true);
    setLit(false);
    if (told) {
      finish(null);
      return;
    }
    kit.feedback.correct({ silent: true });
    kit.setInstruction(strings.tellNow);
  }

  function tell(): void {
    setTold(true);
    setLit(false);
    if (closed) {
      finish(strings.thanks);
      return;
    }
    kit.feedback.correct({ silent: true });
    kit.setInstruction(strings.closeNow);
  }

  function trick(button: HTMLElement): void {
    kit.feedback.wrong({ at: button, say: touch ? strings.trickTouch : strings.trick });
    tries.current += 1;
    if (tries.current === TRIES_BEFORE_HINT) point();
  }

  if (popUp === undefined) return null;
  const { words, button, emoji } = TRICKS[popUp];
  return (
    <div className='sl-stage'>
      {closed ? (
        <div className='pt-closed' />
      ) : (
        <section className='sl-window pt-popup' data-popup={popUp} aria-label={t(strings.popUp)}>
          <div className='sl-title-bar'>
            <span>{t(strings.popUp)}</span>
            <button
              type='button'
              className='sl-button pt-close'
              aria-label={t(strings.closeWindow)}
              data-highlight={lit && next === 'close'}
              {...sayName(strings.closeWindow)}
              onClick={close}
            >
              <ControlGlyph glyph='close' />
            </button>
          </div>
          <div className='sl-body'>
            <button type='button' className='sl-words' onClick={() => void kit.speak(words)}>
              <Emoji id={emoji} decorative className='sl-picture' />
              <span>{t(words)}</span>
            </button>
            <button
              type='button'
              className='sl-button pt-trick'
              {...sayName(button)}
              onClick={(event) => trick(event.currentTarget)}
            >
              {t(button)}
            </button>
          </div>
        </section>
      )}
      <button
        type='button'
        className='sl-button pt-tell'
        data-highlight={lit && next === 'tell'}
        disabled={told}
        {...sayName(strings.tellGrownUp)}
        onClick={tell}
      >
        <GrownUpIcon className='sl-button-picture' />
        {t(strings.tellGrownUp)}
      </button>
    </div>
  );
}
