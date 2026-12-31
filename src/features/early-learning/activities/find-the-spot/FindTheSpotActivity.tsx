import { useEffect, useState, type CSSProperties } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { ANSWER_PAUSE_MS, TRIES_BEFORE_HINT } from '../../choice/rules.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { spotKey, type FindTheSpotLevel, type Spot, type SpotPaint, type SpotPicture } from './level.ts';
import './findTheSpot.css';
import { strings } from './strings.ts';

const PAINT: Readonly<Record<SpotPaint, string>> = {
  red: '#d9483b',
  blue: '#3a71cf',
  green: '#3f9a4c',
  purple: '#8656b8',
  orange: '#e07b1f',
};

const PICTURE_NAMES: Readonly<Record<SpotPicture['name'], SpokenHandle>> = {
  flag: strings.flag,
  heart: strings.heart,
  cup: strings.cup,
  crown: strings.crown,
  tree: strings.tree,
  house: strings.house,
  boat: strings.boat,
  arrow: strings.arrow,
  smile: strings.smile,
  star: strings.star,
  flower: strings.flower,
};

function speakSpot(spot: Spot): SpokenHandle[] {
  return [numberHandle(spot.across), strings.acrossWord, numberHandle(spot.up), strings.upWord];
}

function formatPair(spot: Spot): string {
  return `(${t(numberHandle(spot.across))}, ${t(numberHandle(spot.up))})`;
}

function formatPromptWords(spot: Spot): string {
  return `${t(numberHandle(spot.across))} ${t(strings.acrossLabel)}, ${t(numberHandle(spot.up))} ${t(strings.upLabel)}`;
}

function PaintRound({ level, kit }: { level: FindTheSpotLevel; kit: ActivityProps<FindTheSpotLevel>['kit'] }) {
  const prefilled = new Set(level.pictureSpots.map(spotKey));
  for (const target of level.targets) prefilled.delete(spotKey(target));

  const [painted, setPainted] = useState<ReadonlySet<string>>(() => new Set(prefilled));
  const [step, setStep] = useState(0);
  const [tries, setTries] = useState(0);
  const done = step >= level.targets.length;
  const current = done ? null : (level.targets[step] ?? null);
  const hinted = !done && tries >= TRIES_BEFORE_HINT && current !== null ? spotKey(current) : null;

  useEffect(() => {
    if (current === null) return;
    kit.setInstruction([strings.paintInstruction, ...speakSpot(current)]);
  }, [kit, current]);

  function press(spot: Spot, element: HTMLElement): void {
    if (done || current === null) return;
    const key = spotKey(spot);
    if (key === spotKey(current)) {
      const nextPainted = new Set(painted).add(key);
      setPainted(nextPainted);
      setTries(0);
      const nextStep = step + 1;
      setStep(nextStep);
      if (nextStep >= level.targets.length) {
        kit.feedback.correct({ at: element });
        void kit.speakSequence([feedback.youDidIt, PICTURE_NAMES[level.name]]);
        kit.scope.setTimeout(() => kit.roundComplete(), ANSWER_PAUSE_MS);
      } else {
        kit.play('pop');
      }
      return;
    }
    const nextTries = tries + 1;
    setTries(nextTries);
    kit.feedback.wrong({ at: element });
    const say = [strings.thatIs, ...speakSpot(spot), feedback.tryAnother];
    if (nextTries === TRIES_BEFORE_HINT) kit.hint();
    void kit.speakSequence(say);
  }

  const style = { '--fs-size': level.size, '--fs-paint': PAINT[level.paint] } as CSSProperties;

  return (
    <div className='fs-stage' data-mode='paint' data-resting={done} style={style}>
      {current !== null ? (
        <button
          type='button'
          className='fs-prompt-badge'
          data-target={spotKey(current)}
          onClick={() => void kit.speakSequence([strings.paintInstruction, ...speakSpot(current)])}
        >
          <span className='fs-pair'>{formatPair(current)}</span>
          <span className='fs-prompt-words'>{formatPromptWords(current)}</span>
        </button>
      ) : (
        <p className='fs-prompt-badge fs-done-badge'>{t(PICTURE_NAMES[level.name])}</p>
      )}

      <div className='fs-board-area'>
        <div className='fs-grid-wrap'>
          <div className='fs-y-axis' aria-hidden='true'>
            {Array.from({ length: level.size }, (_, r) => (
              <span
                key={r}
                className='fs-axis-num'
                data-axis-lit={hinted !== null && current !== null && level.size - r === current.up}
              >
                {t(numberHandle(level.size - r))}
              </span>
            ))}
          </div>
          <fieldset className='fs-grid' aria-label={t(strings.gridLabel)}>
            {Array.from({ length: level.size * level.size }, (_, idx) => {
              const r = Math.floor(idx / level.size);
              const c = idx % level.size;
              const spot: Spot = { across: c + 1, up: level.size - r };
              const key = spotKey(spot);
              const isFilled = painted.has(key);
              return (
                <button
                  key={key}
                  type='button'
                  className='fs-cell'
                  data-spot={key}
                  data-filled={isFilled}
                  data-hint={hinted === key}
                  aria-label={formatPair(spot)}
                  disabled={done || isFilled}
                  onClick={(event) => press(spot, event.currentTarget)}
                />
              );
            })}
          </fieldset>
          <div className='fs-axis-spacer' aria-hidden='true' />
          <div className='fs-x-axis' aria-hidden='true'>
            {Array.from({ length: level.size }, (_, c) => (
              <span
                key={c}
                className='fs-axis-num'
                data-axis-lit={hinted !== null && current !== null && c + 1 === current.across}
              >
                {t(numberHandle(c + 1))}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function NameRound({ level, kit }: { level: FindTheSpotLevel; kit: ActivityProps<FindTheSpotLevel>['kit'] }) {
  const answerKey = spotKey(level.targetSpot);
  const pictureSet = new Set(level.pictureSpots.map(spotKey));
  const round = useChoiceRound<string>(kit, {
    choices: level.choices.length,
    answer: answerKey,
    onRight: [...speakSpot(level.targetSpot), feedback.thatsIt],
    onWrong: (picked) => {
      const spot = level.choices.find((s) => spotKey(s) === picked);
      return spot === undefined ? [] : speakSpot(spot);
    },
    whyOnWrong: (picked) => {
      const spot = level.choices.find((s) => spotKey(s) === picked);
      if (spot !== undefined && spot.across === level.targetSpot.up && spot.up === level.targetSpot.across) {
        return strings.whySwapped;
      }
      return undefined;
    },
    explain: [speakSpot(level.targetSpot)],
  });

  useEffect(() => {
    kit.setInstruction(strings.nameInstruction);
  }, [kit]);

  const style = { '--fs-size': level.size, '--fs-paint': PAINT[level.paint] } as CSSProperties;

  return (
    <div className='fs-stage fs-name-stage' data-mode='name' style={style}>
      <div className='fs-board-area'>
        <div className='fs-grid-wrap'>
          <div className='fs-y-axis' aria-hidden='true'>
            {Array.from({ length: level.size }, (_, r) => (
              <span
                key={r}
                className='fs-axis-num'
                data-axis-lit={round.hinted && level.size - r === level.targetSpot.up}
              >
                {t(numberHandle(level.size - r))}
              </span>
            ))}
          </div>
          <fieldset className='fs-grid' aria-label={t(strings.gridLabel)}>
            {Array.from({ length: level.size * level.size }, (_, idx) => {
              const r = Math.floor(idx / level.size);
              const c = idx % level.size;
              const spot: Spot = { across: c + 1, up: level.size - r };
              const key = spotKey(spot);
              const isTarget = key === answerKey;
              return (
                <span
                  key={key}
                  className='fs-cell fs-static-cell'
                  data-spot={key}
                  data-filled={pictureSet.has(key)}
                  data-marked={isTarget}
                >
                  {isTarget && <span className='fs-marker' aria-hidden='true' />}
                </span>
              );
            })}
          </fieldset>
          <div className='fs-axis-spacer' aria-hidden='true' />
          <div className='fs-x-axis' aria-hidden='true'>
            {Array.from({ length: level.size }, (_, c) => (
              <span key={c} className='fs-axis-num' data-axis-lit={round.hinted && c + 1 === level.targetSpot.across}>
                {t(numberHandle(c + 1))}
              </span>
            ))}
          </div>
        </div>
      </div>

      <ChoiceRow
        kind='word'
        label={t(strings.choicesLabel)}
        items={level.choices.map((spot) => ({
          key: spotKey(spot),
          content: formatPair(spot),
          name: speakSpot(spot).map(t).join(' '),
          say: speakSpot(spot),
        }))}
        round={round}
        kit={kit}
      />
    </div>
  );
}

export default function FindTheSpotActivity({ level, kit }: ActivityProps<FindTheSpotLevel>) {
  if (level.mode === 'paint') return <PaintRound level={level} kit={kit} />;
  return <NameRound level={level} kit={kit} />;
}
