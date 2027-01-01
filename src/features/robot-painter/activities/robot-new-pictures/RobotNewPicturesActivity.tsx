import { useEffect, useMemo, useRef, useState } from 'react';
import { FindTheSlipStage, ModeSwitchBar, useFindTheSlip } from '../../../../activityShell/deeper/index.ts';
import type { DeeperKit } from '../../../../activityShell/deeper/deeperKit.ts';
import { speechSettled, type ActivityKit, type ActivityProps } from '../../../../activityShell/kit.ts';
import { BETWEEN_ROUNDS_MS } from '../../../../activityShell/timing.ts';
import { roundSeed } from '../../../../core/activityKit/random.ts';
import { isBandAtLeast } from '../../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import type { MoveDirection } from '../../engine/program.ts';
import type { Puzzle } from '../../engine/puzzle.ts';
import { generateRobotSlip, type RobotSlipChallenge } from '../../engine/robotSlip.ts';
import type { RobotWork } from '../../savedWork.ts';
import { RobotPainter } from '../../screen/RobotPainter.tsx';
import { RobotPaperPreview } from '../robot-free-draw/RobotPuzzleMaker.tsx';
import { strings as freeStrings } from '../robot-free-draw/strings.ts';
import '../robot-free-draw/robotDeeper.css';
import { strings } from './strings.ts';

const DIR_LABEL: Readonly<Record<MoveDirection, SpokenHandle>> = {
  up: freeStrings.dirUp,
  right: freeStrings.dirRight,
  down: freeStrings.dirDown,
  left: freeStrings.dirLeft,
};

const DIR_ARROW: Readonly<Record<MoveDirection, string>> = {
  up: '↑',
  right: '→',
  down: '↓',
  left: '←',
};

function seedFromId(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export default function RobotNewPicturesActivity({ level, band, kit }: ActivityProps<Puzzle, RobotWork>) {
  const canSlip = isBandAtLeast(band, 'band-6-8');
  const [mode, setMode] = useState<'play' | 'make'>('play');

  if (!canSlip) {
    return (
      <RobotPainter
        mode={{ kind: 'puzzle', puzzle: level }}
        band={band}
        isRound
        workKey={`round:${level.id}`}
        kit={kit}
      />
    );
  }

  if (mode === 'make') {
    return (
      <div className='rpd-wrap'>
        <div className='rpd-mode-row'>
          <ModeSwitchBar mode={mode} onChange={setMode} playLabel={strings.modeDraw} makeLabel={strings.modeSlip} />
        </div>
        <div className='rpd-body'>
          <RobotSlipView seed={seedFromId(level.id)} kit={kit} />
        </div>
      </div>
    );
  }

  return (
    <div className='rpd-wrap'>
      <div className='rpd-mode-row'>
        <ModeSwitchBar mode={mode} onChange={setMode} playLabel={strings.modeDraw} makeLabel={strings.modeSlip} />
      </div>
      <div className='rpd-body'>
        <RobotPainter
          mode={{ kind: 'puzzle', puzzle: level }}
          band={band}
          isRound
          workKey={`round:${level.id}`}
          kit={kit}
        />
      </div>
    </div>
  );
}

function slipSignature(challenge: RobotSlipChallenge): string {
  return `${challenge.puzzle.slipStepId}:${challenge.puzzle.steps.map((s) => s.meta?.shown ?? '').join(',')}`;
}

function nextRobotSlip(baseSeed: number, nextIndex: number, previousSignature: string): RobotSlipChallenge {
  for (let offset = 0; offset < 20; offset += 1) {
    const candidate = generateRobotSlip(roundSeed(baseSeed, nextIndex + offset * 31));
    if (slipSignature(candidate) !== previousSignature) return candidate;
  }
  return generateRobotSlip(roundSeed(baseSeed, nextIndex));
}

function RobotSlipView({ seed, kit }: { seed: number; kit: ActivityKit<RobotWork> }) {
  const [slip, setSlip] = useState<{ readonly index: number; readonly challenge: RobotSlipChallenge }>(() => ({
    index: 0,
    challenge: generateRobotSlip(seed),
  }));

  return (
    <div className='rpd-slip-host' data-slip-index={slip.index}>
      <RobotSlipRound
        key={slip.index}
        challenge={slip.challenge}
        kit={kit}
        onNext={() => {
          setSlip((current) => ({
            index: current.index + 1,
            challenge: nextRobotSlip(seed, current.index + 1, slipSignature(current.challenge)),
          }));
        }}
      />
    </div>
  );
}

function RobotSlipRound({
  challenge,
  kit,
  onNext,
}: {
  challenge: RobotSlipChallenge;
  kit: ActivityKit<RobotWork>;
  onNext: () => void;
}) {
  useEffect(() => {
    kit.setInstruction(strings.slipInstruction);
  }, [kit]);

  // The drawing tab closes this view while a fixed slip is still pausing. The pause must then not
  // end the session in the middle of a drawing.
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  // Slip mode is side play inside a drawing round: misses and hints must not touch the real
  // drawing round's difficulty tally, and fixing a slip advances to another slip instead of
  // completing the drawing round.
  const slipKit = useMemo<DeeperKit>(
    () => ({
      scope: kit.scope,
      clock: kit.clock,
      speak: kit.speak,
      speakSequence: kit.speakSequence,
      speakLabel: kit.speakLabel,
      setInstruction: kit.setInstruction,
      play: kit.play,
      feedback: {
        correct: kit.feedback.correct,
        wrong(options = {}) {
          if (options.silent !== true) kit.play('nudge');
          if (options.say !== undefined) void kit.speak(options.say);
        },
      },
      hint(say) {
        if (say !== undefined) void kit.speak(say);
      },
      roundComplete: () => undefined,
      checkpoint: kit.checkpoint,
      recordPractice: kit.recordPractice,
    }),
    [kit],
  );

  const ctrl = useFindTheSlip(slipKit, {
    puzzle: challenge.puzzle,
    onFixedSay: strings.slipFixedWhy,
    onComplete() {
      kit.recordPractice();
      const finishSlip = async (): Promise<void> => {
        await speechSettled(kit);
        if (kit.scope.disposed || !open.current) return;
        kit.checkpoint();
        onNext();
      };
      kit.scope.setTimeout(() => void finishSlip(), BETWEEN_ROUNDS_MS);
    },
  });

  return (
    <FindTheSlipStage
      puzzle={challenge.puzzle}
      controller={ctrl}
      kit={slipKit}
      prompt={strings.slipPrompt}
      layout='row'
      visual={
        <RobotPaperPreview
          target={challenge.targetSegments}
          drawn={ctrl.state.phase === 'fixed' ? challenge.targetSegments : undefined}
          slipped={ctrl.state.phase === 'fixed' ? undefined : challenge.slippedSegments}
        />
      }
      stepSpokenLabel={(step) => {
        const idx = (step.meta?.index ?? 0) + 1;
        const dir = step.meta?.shown ?? 'up';
        return [strings.stepPrefix, numberHandle(idx), DIR_LABEL[dir]];
      }}
      fixSpokenLabel={(fix) => DIR_LABEL[fix.meta?.direction ?? 'up']}
      renderStep={(step, fixed) => {
        const idx = (step.meta?.index ?? 0) + 1;
        const dir = fixed ? (step.meta?.fixed ?? 'up') : (step.meta?.shown ?? 'up');
        return `${String(idx)}. ${DIR_ARROW[dir]} ${t(DIR_LABEL[dir])}`;
      }}
      renderFix={(fix) => {
        const dir = fix.meta?.direction ?? 'up';
        return `${DIR_ARROW[dir]} ${t(DIR_LABEL[dir])}`;
      }}
    />
  );
}
