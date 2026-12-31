import { useEffect, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback, numberHandle } from '../../../../core/strings/shared/index.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { countingUp, numberSteps } from '../../choice/explain.ts';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import '../../math/math.css';
import { dotLayout, type PatternKind, type QuickLookLevel } from './level.ts';
import './quickLook.css';
import { strings } from './strings.ts';

function DotsSvg({ count, pattern, lit = 0 }: { count: number; pattern: PatternKind; lit?: number }) {
  const { width, dots } = dotLayout(count, pattern);
  const radius = width === 200 ? 12 : 11;
  return (
    <svg
      viewBox={`0 0 ${String(width)} 100`}
      className='ql-dots-svg'
      data-dot-count={count}
      aria-hidden='true'
      focusable='false'
    >
      {dots.map((dot, index) => (
        <circle key={index} cx={dot.x} cy={dot.y} r={radius} className={index < lit ? 'ql-dot ql-dot-lit' : 'ql-dot'} />
      ))}
    </svg>
  );
}

/** Friendly original leaf card that covers the dots when the child presses the button. */
function LeafCover() {
  return (
    <div className='ql-leaf-cover' aria-hidden='true'>
      <Emoji id='leaf' decorative className='ql-leaf-emoji' />
    </div>
  );
}

/**
 * Quick look: dots show in a dice-like or ten-frame pattern. No clock and no fixed flash: the
 * child presses to cover the dots with a leaf when ready, and can lift the leaf to look again as
 * often as they like without counting as a hint or mistake.
 */
export default function QuickLookActivity({ level, kit }: ActivityProps<QuickLookLevel>) {
  const [covered, setCovered] = useState(false);
  const counts = countingUp(level.answer);

  const round = useChoiceRound(kit, {
    choices: level.choices.length,
    answer: level.answer,
    onRight: [numberHandle(level.answer), feedback.thatsIt],
    onWrong: (choice) => [numberHandle(choice)],
    explain: numberSteps(counts),
  });

  // Automatically reveal dots when answered or when explaining after two wrong tries.
  const canCover = !round.answered && !round.hinted && round.explaining === null;
  const showDots = !covered || round.answered || round.explaining !== null;
  const litCount = round.explaining === null ? 0 : (counts[round.explaining] ?? 0);

  useEffect(() => {
    // When a hint removes the leaf, update Replay silently so it never names a missing control or interrupts speech.
    if (!canCover) kit.setInstruction(strings.howMany, { speak: false });
    else kit.setInstruction(covered ? strings.howMany : strings.instruction);
  }, [kit, covered, canCover]);

  function cover(): void {
    if (round.answered) return;
    setCovered(true);
    kit.play('put-down');
  }

  function lookAgain(): void {
    if (round.answered) return;
    setCovered(false);
    kit.play('tap');
  }

  return (
    <div className='math-stage ql-stage' data-covered={covered && !showDots}>
      <div className='ql-board'>
        <div className='ql-card' data-wide={dotLayout(level.answer, level.pattern).width > 100}>
          <span className='wk-visually-hidden'>{t(showDots ? strings.dotsCard : strings.coveredCard)}</span>
          <DotsSvg count={level.answer} pattern={level.pattern} lit={litCount} />
          {!showDots && <LeafCover />}
        </div>

        {canCover && (
          <div className='ql-controls'>
            {!covered ? (
              <button
                type='button'
                className='ql-action-btn ql-cover-btn'
                data-action='cover'
                onPointerEnter={() => void kit.speakLabel(strings.coverButton)}
                onFocus={() => void kit.speakLabel(strings.coverButton)}
                onClick={cover}
              >
                <Emoji id='leaf' decorative className='ql-btn-emoji' />
                <span>{t(strings.coverButton)}</span>
              </button>
            ) : (
              <button
                type='button'
                className='ql-action-btn ql-peek-btn'
                data-action='peek'
                onPointerEnter={() => void kit.speakLabel(strings.lookAgainButton)}
                onFocus={() => void kit.speakLabel(strings.lookAgainButton)}
                onClick={lookAgain}
              >
                <Emoji id='leaf' decorative className='ql-btn-emoji' />
                <span>{t(strings.lookAgainButton)}</span>
              </button>
            )}
          </div>
        )}
      </div>

      <ChoiceRow
        kind={level.choiceMode === 'dots' ? 'picture' : 'number'}
        label={t(strings.choicesLabel)}
        items={level.choices.map((value) => ({
          key: value,
          content: level.choiceMode === 'dots' ? <DotsSvg count={value} pattern='dice' /> : t(numberHandle(value)),
          name: `${t(numberHandle(value))} ${t(value === 1 ? strings.dotWord : strings.dotsWord)}`,
          say: [numberHandle(value)],
        }))}
        round={round}
        kit={kit}
      />
    </div>
  );
}
