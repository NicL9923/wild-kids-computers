import { useEffect, useRef, useState } from 'react';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { t } from '../../../../core/strings/defineStrings.ts';
import { feedback } from '../../../../core/strings/shared/index.ts';
import { useStallHint } from '../harness/useStallHint.ts';
import { DeskArt, PartArt } from './ComputerArt.tsx';
import { BOARD, LAYOUTS, type PartId, type PartsLevel, type SceneKind } from './level.ts';
import { PART_NAMES, promptFor } from './prompts.ts';
import { strings } from './strings.ts';
import './partsOfAComputer.css';

/** Wrong picks before the right part lights up. */
export const TRIES_BEFORE_HINT = 2;

/** The pause after the right part, so the child hears its name before the next round. */
const FOUND_PAUSE_MS = 1400;

const SCENE_LABELS = {
  desktop: strings.scene,
  laptop: strings.sceneLaptop,
  tablet: strings.sceneTablet,
} as const;

function placeOf(scene: SceneKind, part: PartId) {
  const box = LAYOUTS[scene][part];
  if (box === undefined) throw new Error(`parts-of-a-computer: no box for ${part} in ${scene}`);
  return {
    left: `${String((box.x / BOARD.width) * 100)}%`,
    top: `${String((box.y / BOARD.height) * 100)}%`,
    width: `${String((box.width / BOARD.width) * 100)}%`,
    height: `${String((box.height / BOARD.height) * 100)}%`,
  };
}

/**
 * A computer on a desk. The child hears a part's name, or at higher difficulty what it does, and
 * clicks it. A wrong pick says that part's own name, so every try still teaches. The parts stay
 * quiet under the pointer, because knowing them is the goal.
 */
export default function PartsOfAComputerActivity({ level, kit }: ActivityProps<PartsLevel>) {
  const [found, setFound] = useState(false);
  const [lit, setLit] = useState(false);
  const tries = useRef(0);
  const prompt = promptFor(level);

  // This round's own question.
  useEffect(() => {
    kit.setInstruction(prompt);
  }, [kit, prompt]);

  useStallHint(kit, found ? null : 'find', () => {
    if (lit) return;
    setLit(true);
    kit.hint(feedback.hereItIs);
  });

  function pick(part: PartId, element: HTMLElement): void {
    if (found) return;
    if (part === level.target) {
      setFound(true);
      setLit(false);
      kit.feedback.correct({ at: element });
      void kit.speakSequence([PART_NAMES[part], feedback.youFoundIt]);
      kit.scope.setTimeout(() => kit.roundComplete(), FOUND_PAUSE_MS);
      return;
    }
    kit.feedback.wrong({ at: element, say: PART_NAMES[part] });
    tries.current += 1;
    if (tries.current === TRIES_BEFORE_HINT && !lit) {
      setLit(true);
      kit.hint();
    }
  }

  return (
    <div className='poc-stage' data-resting={found}>
      <section
        className='poc-scene'
        aria-label={t(SCENE_LABELS[level.scene])}
        data-scene={level.scene}
        data-mode={level.mode}
      >
        <DeskArt scene={level.scene} />
        {level.parts.map((part) => (
          <button
            key={part}
            type='button'
            className='poc-part'
            data-part={part}
            data-hint={lit && part === level.target}
            data-found={found && part === level.target}
            aria-label={t(PART_NAMES[part])}
            style={placeOf(level.scene, part)}
            onClick={(event) => pick(part, event.currentTarget)}
          >
            <PartArt part={part} scene={level.scene} />
          </button>
        ))}
      </section>
    </div>
  );
}
