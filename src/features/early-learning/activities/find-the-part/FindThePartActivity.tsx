import { useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { strings as feedback } from '../../../../core/strings/shared/feedback.ts';
import { boxStyle } from '../../body/boxStyle.ts';
import { childAt } from '../../body/children.ts';
import { colorPaint } from '../../body/ChildArt.tsx';
import '../../body/body.css';
import { useRoundInstruction } from '../../reading/useRoundInstruction.ts';
import { ASKS, type FindThePartLevel } from './level.ts';
import { strings } from './strings.ts';
import { ViewArt } from './ViewArt.tsx';
import { answers, REGIONS, type PartId } from './views.ts';

/** Wrong touches on one question before the place is shown, which counts as a hint. */
const WRONG_BEFORE_HINT = 2;

/** The least wait after the right touch, so the child sees it before the next question. */
const ANSWER_PAUSE_MS = 1600;

function questionAt(level: FindThePartLevel, index: number): PartId {
  const part = level.targets[index];
  if (part === undefined) throw new Error(`Find the part has no question ${String(index)}.`);
  return part;
}

/**
 * A picture of a child and a spoken question. A touch on the asked part is confirmed by name and
 * brings the next question. A touch elsewhere says what that part is and asks again.
 */
export default function FindThePartActivity({ level, kit }: ActivityProps<FindThePartLevel>) {
  const [asked, setAsked] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [found, setFound] = useState(false);
  const target = questionAt(level, asked);
  const hinted = !found && wrong >= WRONG_BEFORE_HINT;

  // Read once when the round starts; later questions set their own.
  useRoundInstruction(kit, [strings[`ask-${target}`]]);

  function touch(part: PartId, element: HTMLElement): void {
    if (found) return;
    if (!answers(target, part)) {
      setWrong(wrong + 1);
      kit.feedback.wrong({ at: element });
      if (wrong + 1 === WRONG_BEFORE_HINT) kit.hint();
      void kit.speakSequence([strings[`that-${part}`], strings[`ask-${target}`]]);
      return;
    }
    setFound(true);
    kit.feedback.correct({ at: element });
    const heard = kit.speakSequence([feedback.yes, strings[`that-${target}`]]);
    // The next question waits for the pause and for the whole confirmation.
    kit.scope.setTimeout(() => void heard.then(goOn), ANSWER_PAUSE_MS);
  }

  function goOn(): void {
    // Leaving stops the voice, which ends the wait after the round is gone.
    if (kit.scope.disposed) return;
    const next = level.targets[asked + 1];
    if (next === undefined) {
      kit.roundComplete();
      return;
    }
    setAsked(asked + 1);
    setWrong(0);
    setFound(false);
    kit.setInstruction(strings[`ask-${next}`]);
  }

  return (
    <div className='body-stage' data-resting={found}>
      <div className='body-board' data-view={level.view} data-asked={target} data-progress={`${asked + 1}/${ASKS}`}>
        <ViewArt view={level.view} paint={colorPaint(childAt(level.child))} />
        {REGIONS[level.view].map((region) => {
          // The ring goes round the asked part alone, not the parts inside it that also answer.
          const own = region.part === target;
          return (
            <button
              key={`${region.part}-${region.box.x}`}
              type='button'
              className='body-region'
              data-part={region.part}
              data-found={found && own}
              data-hint={hinted && own}
              aria-label={t(strings[region.part])}
              style={boxStyle(region.box)}
              onClick={(event) => touch(region.part, event.currentTarget)}
            />
          );
        })}
      </div>
    </div>
  );
}
