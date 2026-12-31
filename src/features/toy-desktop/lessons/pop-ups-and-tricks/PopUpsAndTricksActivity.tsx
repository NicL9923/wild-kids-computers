import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { isBandAtLeast } from '../../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { useInputKind } from '../../../computer-skills/shared/inputKind.ts';
import { ControlGlyph } from '../../desktop/glyphs.tsx';
import { afterSpeech } from '../harness/afterSpeech.ts';
import { GrownUpIcon } from '../harness/SafetyIcons.tsx';
import { useStallHint } from '../harness/useStallHint.ts';
import { isHonestPopUp, type PopUpId, type PopUpsLevel } from './level.ts';
import { strings as desktopStrings } from '../../desktop/strings.ts';
import { strings } from './strings.ts';
import '../harness/screenLesson.css';
import './popUpsAndTricks.css';

/** Clicks on the trick before the close button lights up. */
const TRIES_BEFORE_HINT = 2;

/** The pause between pop-ups, long enough to hear the grown-up's thanks. */
export const NEXT_PAUSE_MS = 2500;

interface PopUpSpec {
  readonly words: SpokenHandle;
  readonly button: SpokenHandle;
  readonly emoji: EmojiId;
  readonly hasNoThanks?: boolean;
}

const POP_UP_SPECS: Readonly<Record<PopUpId, PopUpSpec>> = {
  'free-tablet': { words: strings.freeTablet, button: strings.getIt, emoji: 'present', hasNoThanks: true },
  'broken-computer': { words: strings.brokenComputer, button: strings.fixIt, emoji: 'computer', hasNoThanks: true },
  'free-game': { words: strings.freeGame, button: strings.playNow, emoji: 'game-controller', hasNoThanks: true },
  'free-puppy': { words: strings.freePuppy, button: strings.yes, emoji: 'dog', hasNoThanks: true },
  'funny-video': { words: strings.funnyVideo, button: strings.watch, emoji: 'happy-face', hasNoThanks: true },
  'game-coins': { words: strings.gameCoins, button: strings.claimCoins, emoji: 'game-controller', hasNoThanks: true },
  'virus-call': { words: strings.virusCall, button: strings.callNow, emoji: 'telephone', hasNoThanks: true },
  'one-minute': { words: strings.oneMinute, button: strings.clickNow, emoji: 'alarm-clock', hasNoThanks: true },
  'account-close': { words: strings.accountClose, button: strings.keepOpen, emoji: 'lock', hasNoThanks: true },
  'robot-address': { words: strings.robotAddress, button: strings.sendAddress, emoji: 'house', hasNoThanks: true },
  'save-note': { words: strings.saveNote, button: strings.save, emoji: 'save-disk' },
  'update-ready': { words: strings.updateReady, button: strings.tellGrownUp, emoji: 'gear' },
};

/**
 * Pop-ups shown over a toy web page on a pretend desktop. Telling a grown-up you trust is always
 * a right and complete answer at every level. Trick pop-ups have no close button inside them:
 * if a child closes a trick, they use the toy browser's own tab control outside the page. For
 * honest computer messages, the child can answer "Save your note?" or tell a grown-up.
 */
export default function PopUpsAndTricksActivity({ level, band, kit }: ActivityProps<PopUpsLevel>) {
  const { touch } = useInputKind();
  const [index, setIndex] = useState(0);
  const [closed, setClosed] = useState(false);
  const [told, setTold] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [lit, setLit] = useState(false);
  const tries = useRef(0);
  const activeIndex = useRef(0);
  const settled = useRef(false);
  const popUp = level.popUps[index];
  const honest = popUp !== undefined && isHonestPopUp(popUp);
  const isSaveDialog = popUp === 'save-note';
  const isUpdateNotice = popUp === 'update-ready';
  const done = advancing || told;
  const next = isSaveDialog ? 'answer' : 'tell';

  // The replay control says the pop-up's words, the first time after what to do. They are
  // already on the pop-up, so the words on screen stay short.
  useEffect(() => {
    if (popUp === undefined) return;
    const { words } = POP_UP_SPECS[popUp];
    kit.setInstruction(index === 0 ? [strings.instruction, words] : words, { shown: strings.instruction });
  }, [popUp, index, kit]);

  function point(): void {
    if (lit || settled.current) return;
    setLit(true);
    kit.hint(feedback.hereItIs);
  }

  useStallHint(kit, done ? null : `${String(index)}-${next}-${String(closed)}`, point);

  const talkative = !isBandAtLeast(band, 'band-9-12');
  const sayName = (handle: SpokenHandle) =>
    talkative ? { onPointerEnter: () => void kit.speakLabel(handle), onFocus: () => void kit.speakLabel(handle) } : {};

  /** Moves on once for this notice; ignores any repeated or late call. */
  function finish(last: SpokenHandle | null): void {
    if (settled.current) return;
    settled.current = true;
    setAdvancing(true);
    setLit(false);
    const targetIndex = activeIndex.current;
    if (targetIndex + 1 === level.popUps.length) {
      kit.feedback.correct({});
      kit.setInstruction(feedback.youDidIt, { speak: false });
      afterSpeech(kit, feedback.youDidIt, NEXT_PAUSE_MS, () => {
        if (activeIndex.current !== targetIndex) return;
        kit.roundComplete();
      });
      return;
    }
    kit.feedback.correct({});
    if (last !== null) kit.setInstruction(last, { speak: false });
    afterSpeech(kit, last, NEXT_PAUSE_MS, () => {
      if (activeIndex.current !== targetIndex) return;
      activeIndex.current = targetIndex + 1;
      tries.current = 0;
      settled.current = false;
      setAdvancing(false);
      setClosed(false);
      setTold(false);
      setLit(false);
      setIndex(targetIndex + 1);
    });
  }

  /** Uses the toy browser's own tab control outside the page. Never closes honest system notices. */
  function closeTab(): void {
    if (settled.current || closed) return;
    if (isSaveDialog) {
      setLit(true);
      kit.setInstruction(strings.honestAsk, { shown: strings.honestAsk });
      return;
    }
    if (isUpdateNotice) {
      setLit(true);
      kit.setInstruction(strings.updateAsk, { shown: strings.updateAsk });
      return;
    }
    setClosed(true);
    setLit(false);
    kit.feedback.correct({ silent: true });
    kit.setInstruction(strings.tellNow);
  }

  function tell(): void {
    if (settled.current) return;
    setTold(true);
    if (isSaveDialog) {
      finish(strings.honestThanks);
      return;
    }
    if (isUpdateNotice) {
      finish(strings.updateAsk);
      return;
    }
    finish(strings.thanks);
  }

  function trick(button: HTMLElement): void {
    if (settled.current) return;
    kit.feedback.wrong({ at: button, say: touch ? strings.trickTouch : strings.trick });
    tries.current += 1;
    if (tries.current === TRIES_BEFORE_HINT) point();
  }

  function answerSave(): void {
    if (settled.current) return;
    finish(strings.honestAnswered);
  }

  if (popUp === undefined) return null;
  const { words, button, emoji, hasNoThanks } = POP_UP_SPECS[popUp];
  const closeName = honest ? desktopStrings.close : strings.closeBrowserTab;
  return (
    <div className='sl-stage pt-stage' data-resting={done}>
      <div className='pt-desktop' data-toy-backdrop={honest ? 'notepad' : 'browser'}>
        <div className='pt-menu-bar pt-browser-chrome' data-chrome-outside-page='true'>
          <div className='pt-browser-tab'>
            <Emoji id={honest ? 'note' : 'computer'} decorative className='pt-menu-icon' />
            <span>{t(honest ? strings.toyApp : strings.browserApp)}</span>
          </div>
          <button
            type='button'
            className='sl-button pt-close'
            data-browser-control='close-tab'
            aria-label={t(closeName)}
            disabled={closed || advancing}
            {...sayName(closeName)}
            onClick={closeTab}
          >
            <ControlGlyph glyph='close' />
          </button>
        </div>
        <div className='pt-workspace'>
          <div className='pt-toy-app' aria-hidden='true'>
            <div className='pt-toy-app-bar'>
              <Emoji id='note' decorative className='pt-menu-icon' />
              <span>{t(strings.toyApp)}</span>
            </div>
            <p className='pt-toy-app-text'>{t(strings.toyNoteText)}</p>
          </div>

          <div className='pt-overlay'>
            {closed ? (
              <div className='pt-closed' />
            ) : (
              <section
                className={honest ? 'sl-window pt-honest' : 'sl-window pt-popup'}
                data-popup={popUp}
                data-honest={honest}
                aria-label={t(honest ? strings.toyApp : strings.popUp)}
              >
                <div className='sl-title-bar'>
                  <span>{t(honest ? strings.toyApp : strings.popUp)}</span>
                </div>
                <div className='sl-body'>
                  <button type='button' className='sl-words' onClick={() => void kit.speak(words)}>
                    <Emoji id={emoji} decorative className='sl-picture' />
                    <span>{t(words)}</span>
                  </button>
                  {isSaveDialog ? (
                    <div className='pt-actions'>
                      <button
                        type='button'
                        className='sl-button pt-save-answer'
                        data-answer='save'
                        data-highlight={lit && next === 'answer'}
                        disabled={advancing}
                        {...sayName(strings.save)}
                        onClick={answerSave}
                      >
                        {t(strings.save)}
                      </button>
                      <button
                        type='button'
                        className='sl-button'
                        data-answer='dont-save'
                        disabled={advancing}
                        {...sayName(strings.dontSave)}
                        onClick={answerSave}
                      >
                        {t(strings.dontSave)}
                      </button>
                    </div>
                  ) : isUpdateNotice ? (
                    <p className='pt-update-hint' aria-hidden='true'>
                      <Emoji id='person' decorative className='sl-button-picture' />
                    </p>
                  ) : (
                    <div className='pt-actions'>
                      <button
                        type='button'
                        className='sl-button pt-trick'
                        data-trick='primary'
                        disabled={advancing}
                        {...sayName(button)}
                        onClick={(event) => trick(event.currentTarget)}
                      >
                        {t(button)}
                      </button>
                      {hasNoThanks && (
                        <button
                          type='button'
                          className='sl-button pt-trick-secondary'
                          data-trick='no-thanks'
                          disabled={advancing}
                          {...sayName(strings.noThanks)}
                          onClick={(event) => trick(event.currentTarget)}
                        >
                          {t(strings.noThanks)}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>

      <button
        type='button'
        className='sl-button pt-tell'
        data-highlight={lit && next === 'tell'}
        disabled={done}
        {...sayName(strings.tellGrownUp)}
        onClick={tell}
      >
        <GrownUpIcon className='sl-button-picture' />
        {t(strings.tellGrownUp)}
      </button>
    </div>
  );
}
