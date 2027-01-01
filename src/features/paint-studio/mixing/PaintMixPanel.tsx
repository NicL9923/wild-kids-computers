import { ArrowRight, Check, HelpCircle, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { InterfaceIcon } from '../../../components/ui/InterfaceIcon.tsx';
import type { Band } from '../../../core/bands.ts';
import type { Color } from '../../../core/paint/color.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { CheckMark, EmojiPicture, StudioButton } from '../studio/controls.tsx';
import { PickerPanel } from '../studio/panels.tsx';
import { cssColor, needsDarkMark } from '../studio/studioOptions.ts';
import {
  PAINT_SWATCHES,
  basePaintsFor,
  buildPredictMixRounds,
  buildWarmCoolDeck,
  mixPaints,
  type BasePaintId,
  type ColorTemperature,
  type MixedColorId,
} from './paintMixing.ts';
import { strings } from './strings.ts';
import './paintMix.css';

type Tab = 'mix' | 'warm-cool';
type MixSubMode = 'predict' | 'free';

function ColorDrop({
  swatchId,
  label,
  emphasis,
  chosen = false,
  tried = false,
  hint = false,
  onClick,
}: {
  readonly swatchId: MixedColorId;
  readonly label?: string;
  readonly emphasis?: 'result';
  readonly chosen?: boolean;
  readonly tried?: boolean;
  readonly hint?: boolean;
  readonly onClick?: () => void;
}) {
  const swatch = PAINT_SWATCHES[swatchId];
  const text = label ?? t(swatch.name);
  if (onClick === undefined) {
    return (
      <span
        className='wk-paint-mix-blob'
        data-color-id={swatchId}
        data-role={emphasis}
        data-mark={needsDarkMark(swatch.color) ? 'dark' : 'light'}
        style={{ '--wk-swatch': cssColor(swatch.color) }}
      >
        <span className='wk-paint-mix-blob-label wk-reading-text'>{text}</span>
      </span>
    );
  }
  return (
    <button
      type='button'
      className='wk-button wk-paint-mix-choice'
      data-color-id={swatchId}
      data-tried={tried ? 'true' : undefined}
      data-hint={hint ? 'true' : undefined}
      aria-label={text}
      aria-pressed={chosen}
      onClick={onClick}
    >
      <span
        className='wk-paint-swatch wk-paint-mix-dot'
        data-mark={needsDarkMark(swatch.color) ? 'dark' : 'light'}
        style={{ '--wk-swatch': cssColor(swatch.color) }}
        aria-hidden='true'
      >
        {chosen && <CheckMark />}
      </span>
      <span className='wk-reading-text'>{text}</span>
    </button>
  );
}

/**
 * Interactive real-paint mixing lab and warm/cool color sort inside Paint Studio.
 * Uses real subtractive pigment results (e.g. blue + yellow = green) rather than RGB light mixing.
 */
export function PaintMixPanel({
  band,
  seed = 11,
  onUseColor,
  onClose,
  say,
  play,
}: {
  readonly band: Band;
  readonly seed?: number;
  readonly onUseColor: (color: Color, name: SpokenHandle) => void;
  readonly onClose: () => void;
  readonly say: (handle: SpokenHandle) => void;
  readonly play?: (name: 'chime' | 'pop' | 'snap') => void;
}) {
  const [tab, setTab] = useState<Tab>('mix');
  const [subMode, setSubMode] = useState<MixSubMode>('predict');

  // Predict-the-mix state
  const [mixSeed, setMixSeed] = useState(seed);
  const predictRounds = useMemo(() => buildPredictMixRounds(band, mixSeed), [band, mixSeed]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [mixMisses, setMixMisses] = useState(0);
  const [mixTried, setMixTried] = useState<ReadonlySet<MixedColorId>>(() => new Set());
  const [mixSolved, setMixSolved] = useState(false);

  // Free two-paint mix state
  const basePaints = useMemo(() => basePaintsFor(band), [band]);
  const [firstPaint, setFirstPaint] = useState<BasePaintId>('blue');
  const [secondPaint, setSecondPaint] = useState<BasePaintId>('yellow');

  // Warm & cool sort state
  const [sortSeed, setSortSeed] = useState(seed + 7);
  const warmCoolDeck = useMemo(() => buildWarmCoolDeck(sortSeed), [sortSeed]);
  const [sortIndex, setSortIndex] = useState(0);
  const [sortMisses, setSortMisses] = useState(0);
  const [sortedWarm, setSortedWarm] = useState<readonly BasePaintId[]>([]);
  const [sortedCool, setSortedCool] = useState<readonly BasePaintId[]>([]);

  const activeMixRound = predictRounds[roundIndex % predictRounds.length];
  const freeResult = mixPaints(firstPaint, secondPaint);
  const currentSortItem = warmCoolDeck[sortIndex];
  const allSorted = sortIndex >= warmCoolDeck.length;

  const activeLine =
    tab === 'warm-cool'
      ? allSorted
        ? strings.allSorted
        : strings.warmCoolPrompt
      : subMode === 'free'
        ? strings.freeMixPrompt
        : mixSolved && activeMixRound !== undefined
          ? activeMixRound.explain
          : strings.predictPrompt;

  useEffect(() => {
    say(strings.predictPrompt);
  }, [say]);

  const switchTab = (next: Tab) => {
    setTab(next);
    if (next === 'warm-cool') {
      say(allSorted ? strings.allSorted : strings.warmCoolPrompt);
    } else {
      say(subMode === 'free' ? strings.freeMixPrompt : strings.predictPrompt);
    }
  };

  const switchSubMode = (next: MixSubMode) => {
    setSubMode(next);
    say(next === 'free' ? strings.freeMixPrompt : strings.predictPrompt);
  };

  const pickPrediction = (choiceId: MixedColorId) => {
    if (activeMixRound === undefined || mixSolved) return;
    if (choiceId === activeMixRound.answer) {
      setMixSolved(true);
      play?.('chime');
      say(activeMixRound.explain);
      return;
    }
    const nextMisses = mixMisses + 1;
    setMixMisses(nextMisses);
    setMixTried((prev) => new Set(prev).add(choiceId));
    say(nextMisses >= 2 ? activeMixRound.explain : strings.tryAgainMix);
  };

  const nextMixRound = () => {
    const nextIdx = roundIndex + 1;
    if (nextIdx >= predictRounds.length) {
      setMixSeed((s) => (s + 1) >>> 0);
      setRoundIndex(0);
    } else {
      setRoundIndex(nextIdx);
    }
    setMixMisses(0);
    setMixTried(new Set());
    setMixSolved(false);
    say(strings.predictPrompt);
  };

  const pickTemperature = (bucket: ColorTemperature) => {
    if (currentSortItem === undefined) return;
    if (currentSortItem.temperature === bucket) {
      play?.('chime');
      if (bucket === 'warm') setSortedWarm((prev) => [...prev, currentSortItem.id]);
      else setSortedCool((prev) => [...prev, currentSortItem.id]);
      const nextIdx = sortIndex + 1;
      setSortIndex(nextIdx);
      setSortMisses(0);
      if (nextIdx >= warmCoolDeck.length) {
        say(strings.allSorted);
      } else {
        say(bucket === 'warm' ? strings.warmExplain : strings.coolExplain);
      }
      return;
    }
    const nextMisses = sortMisses + 1;
    setSortMisses(nextMisses);
    if (nextMisses >= 2) {
      say(currentSortItem.temperature === 'warm' ? strings.warmExplain : strings.coolExplain);
    } else {
      say(strings.warmCoolClue);
    }
  };

  const resetSort = () => {
    setSortSeed((s) => (s + 1) >>> 0);
    setSortIndex(0);
    setSortMisses(0);
    setSortedWarm([]);
    setSortedCool([]);
    say(strings.warmCoolPrompt);
  };

  const mixAnswerSwatch = activeMixRound !== undefined ? PAINT_SWATCHES[activeMixRound.answer] : null;
  const firstSwatch = PAINT_SWATCHES[firstPaint];
  const secondSwatch = PAINT_SWATCHES[secondPaint];

  return (
    <PickerPanel title={t(strings.panelTitle)} onClose={onClose} onReplay={() => say(activeLine)} wide>
      <div className='wk-paint-mix-shell' data-mix-tab={tab}>
        <div className='wk-paint-mix-header'>
          <fieldset className='wk-paint-mix-tabgroup' aria-label={t(strings.panelTitle)}>
            <StudioButton
              className='wk-paint-idea-toggle'
              label={t(strings.mixTab)}
              picture={<EmojiPicture id='paint-palette' />}
              pressed={tab === 'mix'}
              onClick={() => switchTab('mix')}
            />
            <StudioButton
              className='wk-paint-idea-toggle'
              label={t(strings.warmCoolTab)}
              picture={<EmojiPicture id='sun' />}
              pressed={tab === 'warm-cool'}
              onClick={() => switchTab('warm-cool')}
            />
          </fieldset>

          {tab === 'mix' && (
            <div className='wk-paint-mix-tabgroup'>
              <StudioButton
                className='wk-paint-idea-toggle'
                label={t(strings.predictMode)}
                picture={<EmojiPicture id='thinking-face' />}
                pressed={subMode === 'predict'}
                onClick={() => switchSubMode('predict')}
              />
              <StudioButton
                className='wk-paint-idea-toggle'
                label={t(strings.freeMixMode)}
                picture={<EmojiPicture id='paintbrush' />}
                pressed={subMode === 'free'}
                onClick={() => switchSubMode('free')}
              />
            </div>
          )}
        </div>

        {tab === 'mix' ? (
          <div className='wk-paint-mix-stage' data-mix-mode={subMode}>
            {subMode === 'predict' && activeMixRound !== undefined && mixAnswerSwatch !== null ? (
              <div className='wk-paint-mix-body' data-mix-recipe={activeMixRound.id}>
                <p className='wk-paint-mix-prompt wk-reading-text'>
                  {t(mixSolved ? activeMixRound.explain : strings.predictPrompt)}
                </p>
                <div className='wk-paint-mix-equation'>
                  <ColorDrop swatchId={activeMixRound.first} />
                  <span className='wk-paint-mix-op' aria-hidden='true'>
                    <Plus />
                  </span>
                  <ColorDrop swatchId={activeMixRound.second} />
                  <span className='wk-paint-mix-op' aria-hidden='true'>
                    <ArrowRight />
                  </span>
                  {mixSolved ? (
                    <ColorDrop swatchId={activeMixRound.answer} emphasis='result' />
                  ) : (
                    <span className='wk-paint-mix-mystery' aria-hidden='true'>
                      <HelpCircle />
                    </span>
                  )}
                </div>

                <div className='wk-paint-mix-choices'>
                  {activeMixRound.choices.map((choiceId) => (
                    <ColorDrop
                      key={choiceId}
                      swatchId={choiceId}
                      chosen={mixSolved && choiceId === activeMixRound.answer}
                      tried={mixTried.has(choiceId)}
                      hint={!mixSolved && mixMisses >= 2 && choiceId === activeMixRound.answer}
                      onClick={() => pickPrediction(choiceId)}
                    />
                  ))}
                </div>

                {mixSolved && (
                  <div className='wk-paint-idea-actions'>
                    <StudioButton
                      className='wk-paint-idea-action'
                      data-variant='primary'
                      label={t(strings.paintWithColor)}
                      picture={<EmojiPicture id='paintbrush' />}
                      onClick={() => {
                        onUseColor(mixAnswerSwatch.color, mixAnswerSwatch.name);
                        onClose();
                      }}
                    />
                    <StudioButton
                      className='wk-paint-idea-action'
                      label={t(strings.nextMix)}
                      picture={<InterfaceIcon name='page-next' />}
                      onClick={nextMixRound}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className='wk-paint-mix-body' data-free-mix-result={freeResult.id}>
                <p className='wk-paint-mix-prompt wk-reading-text'>{t(strings.freeMixPrompt)}</p>
                <div className='wk-paint-mix-equation'>
                  <ColorDrop swatchId={firstPaint} />
                  <span className='wk-paint-mix-op' aria-hidden='true'>
                    <Plus />
                  </span>
                  <ColorDrop swatchId={secondPaint} />
                  <span className='wk-paint-mix-op' aria-hidden='true'>
                    <ArrowRight />
                  </span>
                  <ColorDrop swatchId={freeResult.id} emphasis='result' />
                  <StudioButton
                    className='wk-paint-idea-action'
                    data-variant='primary'
                    label={t(strings.paintWithColor)}
                    picture={<EmojiPicture id='paintbrush' />}
                    onClick={() => {
                      onUseColor(freeResult.color, freeResult.name);
                      onClose();
                    }}
                  />
                </div>

                <div className='wk-paint-mix-trays'>
                  <fieldset className='wk-paint-mix-tray' aria-label={t(strings.firstPaint)}>
                    <span className='wk-paint-mix-tray-head' aria-hidden='true'>
                      <span
                        className='wk-paint-mix-tray-badge'
                        data-mark={needsDarkMark(firstSwatch.color) ? 'dark' : 'light'}
                        style={{ '--wk-swatch': cssColor(firstSwatch.color) }}
                      >
                        {1}
                      </span>
                      <span className='wk-reading-text'>{t(strings.firstPaint)}</span>
                    </span>
                    <div className='wk-paint-mix-swatches'>
                      {basePaints.map((paintId) => (
                        <button
                          key={paintId}
                          type='button'
                          className='wk-paint-swatch'
                          data-first-paint={paintId}
                          data-mark={needsDarkMark(PAINT_SWATCHES[paintId].color) ? 'dark' : 'light'}
                          aria-label={`${t(strings.firstPaint)} ${t(PAINT_SWATCHES[paintId].name)}`}
                          aria-pressed={firstPaint === paintId}
                          style={{ '--wk-swatch': cssColor(PAINT_SWATCHES[paintId].color) }}
                          onClick={() => {
                            setFirstPaint(paintId);
                            play?.('pop');
                            say(mixPaints(paintId, secondPaint).name);
                          }}
                        >
                          {firstPaint === paintId && <CheckMark />}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className='wk-paint-mix-tray' aria-label={t(strings.secondPaint)}>
                    <span className='wk-paint-mix-tray-head' aria-hidden='true'>
                      <span
                        className='wk-paint-mix-tray-badge'
                        data-mark={needsDarkMark(secondSwatch.color) ? 'dark' : 'light'}
                        style={{ '--wk-swatch': cssColor(secondSwatch.color) }}
                      >
                        {2}
                      </span>
                      <span className='wk-reading-text'>{t(strings.secondPaint)}</span>
                    </span>
                    <div className='wk-paint-mix-swatches'>
                      {basePaints.map((paintId) => (
                        <button
                          key={paintId}
                          type='button'
                          className='wk-paint-swatch'
                          data-second-paint={paintId}
                          data-mark={needsDarkMark(PAINT_SWATCHES[paintId].color) ? 'dark' : 'light'}
                          aria-label={`${t(strings.secondPaint)} ${t(PAINT_SWATCHES[paintId].name)}`}
                          aria-pressed={secondPaint === paintId}
                          style={{ '--wk-swatch': cssColor(PAINT_SWATCHES[paintId].color) }}
                          onClick={() => {
                            setSecondPaint(paintId);
                            play?.('pop');
                            say(mixPaints(firstPaint, paintId).name);
                          }}
                        >
                          {secondPaint === paintId && <CheckMark />}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className='wk-paint-mix-stage' data-warm-cool-done={allSorted ? 'true' : 'false'}>
            <p className='wk-paint-mix-prompt wk-reading-text'>
              {t(allSorted ? strings.allSorted : strings.warmCoolPrompt)}
            </p>
            {!allSorted && currentSortItem !== undefined && (
              <div className='wk-paint-sort-card' data-sort-color={currentSortItem.id}>
                <ColorDrop swatchId={currentSortItem.id} emphasis='result' />
              </div>
            )}
            <div className='wk-paint-sort-buckets'>
              <button
                type='button'
                className='wk-button wk-paint-sort-bucket'
                data-bucket='warm'
                data-hint={
                  !allSorted && sortMisses >= 2 && currentSortItem?.temperature === 'warm' ? 'true' : undefined
                }
                disabled={allSorted}
                onClick={() => pickTemperature('warm')}
              >
                <EmojiPicture id='sun' />
                <span className='wk-reading-text'>{t(strings.warm)}</span>
                <span className='wk-paint-sort-chips' aria-hidden='true'>
                  {sortedWarm.map((id) => (
                    <span
                      key={id}
                      className='wk-paint-sort-chip'
                      style={{ '--wk-swatch': cssColor(PAINT_SWATCHES[id].color) }}
                    />
                  ))}
                </span>
              </button>
              <button
                type='button'
                className='wk-button wk-paint-sort-bucket'
                data-bucket='cool'
                data-hint={
                  !allSorted && sortMisses >= 2 && currentSortItem?.temperature === 'cool' ? 'true' : undefined
                }
                disabled={allSorted}
                onClick={() => pickTemperature('cool')}
              >
                <EmojiPicture id='wave' />
                <span className='wk-reading-text'>{t(strings.cool)}</span>
                <span className='wk-paint-sort-chips' aria-hidden='true'>
                  {sortedCool.map((id) => (
                    <span
                      key={id}
                      className='wk-paint-sort-chip'
                      style={{ '--wk-swatch': cssColor(PAINT_SWATCHES[id].color) }}
                    />
                  ))}
                </span>
              </button>
            </div>
            {allSorted && (
              <div className='wk-paint-idea-actions'>
                <StudioButton
                  className='wk-paint-idea-action'
                  data-variant='primary'
                  label={t(strings.sortAgain)}
                  picture={<Check aria-hidden='true' />}
                  onClick={resetSort}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </PickerPanel>
  );
}
