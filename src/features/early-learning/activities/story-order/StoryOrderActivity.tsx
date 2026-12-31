import { useEffect, useMemo, useState } from 'react';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { useStageSort } from '../animal-homes/useStageSort.ts';
import type { StoryOrderLevel } from './level.ts';
import { WHY_ANSWER, type BeatIndex, type StoryId, type WhyKey } from './stories.ts';
import { StoryScene } from './StoryScene.tsx';
import './storyOrder.css';
import { strings } from './strings.ts';

type BeatItemId = `beat-${BeatIndex}`;
type SlotTargetId = `slot-${BeatIndex}`;

const beatItemId = (beat: BeatIndex): BeatItemId => `beat-${beat}`;
const slotTargetId = (beat: BeatIndex): SlotTargetId => `slot-${beat}`;

const SLOT_NAMES: readonly SpokenHandle[] = [strings.slot1, strings.slot2, strings.slot3, strings.slot4];

function beatFromItem(item: BeatItemId): BeatIndex {
  switch (item) {
    case 'beat-0':
      return 0;
    case 'beat-1':
      return 1;
    case 'beat-2':
      return 2;
    case 'beat-3':
      return 3;
  }
}

function beatHandle(storyId: StoryId, beat: BeatIndex): SpokenHandle {
  return strings[`${storyId}-${beat}`];
}

function whyOptionHandle(storyId: StoryId, key: WhyKey): SpokenHandle {
  return strings[`${storyId}-${key}`];
}

/**
 * Story order: plays a short spoken story, then lets the child carry the story pictures into
 * order (slots 1..3 or 1..4). Older rounds follow up with a "Why did it happen?" pick-one check.
 */
export default function StoryOrderActivity({ level, kit }: ActivityProps<StoryOrderLevel>) {
  const [phase, setPhase] = useState<'order' | 'why'>('order');

  if (phase === 'why' && level.askWhy) {
    return <WhyStep level={level} kit={kit} />;
  }

  return <OrderStep level={level} kit={kit} onOrdered={level.askWhy ? () => setPhase('why') : null} />;
}

function OrderStep({
  level,
  kit,
  onOrdered,
}: {
  level: StoryOrderLevel;
  kit: ActivityKit;
  onOrdered: (() => void) | null;
}) {
  const storyLines = useMemo(
    () => level.beats.map((beat) => beatHandle(level.storyId, beat)),
    [level.beats, level.storyId],
  );

  useEffect(() => {
    kit.setInstruction([strings.instruction, ...storyLines], { shown: [strings.instruction] });
  }, [kit, storyLines]);

  const openBeats = useMemo(
    () => (level.firstFixed ? level.beats.slice(1) : level.beats),
    [level.beats, level.firstFixed],
  );

  const { carry, placed, hint, attachTray } = useStageSort<BeatItemId, SlotTargetId>(kit, {
    required: openBeats.map(beatItemId),
    targets: openBeats.map(slotTargetId),
    fits: (item, target) => item.slice('beat-'.length) === target.slice('slot-'.length),
    onPlaced: (item) => [beatHandle(level.storyId, beatFromItem(item))],
    onDone: (item) => [beatHandle(level.storyId, beatFromItem(item)), feedback.youDidIt],
    onMiss: (item) => [beatHandle(level.storyId, beatFromItem(item))],
    targetName: (target) => {
      const idx = Number(target.slice('slot-'.length));
      return SLOT_NAMES[idx] ?? strings.slot1;
    },
    onFinished: onOrdered,
  });

  return (
    <div className='so-stage' data-phase='order' data-count={level.beats.length}>
      <div className='so-controls'>
        <button
          type='button'
          className='so-hear-btn'
          data-action='hear-story'
          onClick={() => void kit.speakSequence(storyLines)}
        >
          <Emoji id='speaker' className='so-hear-icon' decorative />
          <span>{t(strings.hearStory)}</span>
        </button>
      </div>

      <ul ref={attachTray} className='so-tray' aria-label={t(strings.trayLabel)}>
        {level.tray.map((beat) => {
          const id = beatItemId(beat);
          const line = beatHandle(level.storyId, beat);
          return (
            <li key={id} className='so-tray-spot'>
              {!placed.has(id) && (
                <button
                  type='button'
                  className='so-card'
                  data-beat={beat}
                  data-hint={hint?.item === id}
                  aria-label={t(line)}
                  onPointerEnter={() => void kit.speakLabel(line)}
                  onFocus={() => void kit.speakLabel(line)}
                  {...carry.item(id)}
                >
                  <StoryScene storyId={level.storyId} beat={beat} />
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <ol className='so-slots' aria-label={t(strings.slotsLabel)}>
        {level.beats.map((beat, index) => {
          const targetId = slotTargetId(beat);
          const fixed = level.firstFixed && beat === 0;
          const placedBeat = fixed
            ? beat
            : openBeats.find((candidate) => placed.get(beatItemId(candidate)) === targetId);
          const slotName = SLOT_NAMES[index] ?? strings.slot1;
          return (
            <li
              key={targetId}
              className='so-slot'
              data-story-slot={beat}
              data-filled={placedBeat !== undefined}
              data-hint={!fixed && hint?.target === targetId}
              aria-label={t(slotName)}
              onPointerEnter={() => void kit.speakLabel(slotName)}
              {...(fixed ? {} : carry.target(targetId))}
            >
              <span className='so-slot-num' aria-hidden='true'>
                {String(index + 1)}
              </span>
              {placedBeat !== undefined && (
                <span className='so-placed' data-placed-beat={placedBeat}>
                  <StoryScene storyId={level.storyId} beat={placedBeat} />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function WhyStep({ level, kit }: { level: StoryOrderLevel; kit: ActivityKit }) {
  const question = strings[`${level.storyId}-q`];
  const why = strings[`${level.storyId}-why`];
  const storyLines = useMemo(
    () => level.beats.map((beat) => beatHandle(level.storyId, beat)),
    [level.beats, level.storyId],
  );
  const round = useChoiceRound<WhyKey>(kit, {
    choices: level.whyChoices.length,
    answer: WHY_ANSWER,
    onRight: [why, feedback.thatsIt],
    explain: [[why]],
  });

  useEffect(() => {
    kit.setInstruction([strings.whyInstruction, question], { shown: [strings.whyInstruction] });
  }, [kit, question]);

  return (
    <div className='so-why-stage' data-phase='why' data-resting={round.resting}>
      <div className='so-why-top'>
        <ol className='so-mini-strip' aria-label={t(strings.slotsLabel)}>
          {level.beats.map((beat) => (
            <li key={beat} className='so-mini-card'>
              <StoryScene storyId={level.storyId} beat={beat} />
            </li>
          ))}
        </ol>
        <div className='so-why-prompt'>
          <button
            type='button'
            className='so-hear-btn'
            data-action='hear-story'
            onClick={() => void kit.speakSequence(storyLines)}
          >
            {t(strings.hearStory)}
          </button>
          <p className='so-why-question'>{t(question)}</p>
        </div>
      </div>

      <ChoiceRow
        kind='sentence'
        label={t(strings.answersLabel)}
        items={level.whyChoices.map((key) => {
          const handle = whyOptionHandle(level.storyId, key);
          return { key, content: t(handle), say: [handle] };
        })}
        round={round}
        kit={kit}
      />
    </div>
  );
}
