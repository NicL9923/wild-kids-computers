import { useEffect, useMemo, useState } from 'react';
import { FindTheSlipStage, ModeSwitchBar, useFindTheSlip } from '../../../../activityShell/deeper/index.ts';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { isBandAtLeast } from '../../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { numberHandle } from '../../../../core/strings/shared/index.ts';
import type { MoveDirection } from '../../engine/program.ts';
import type { Puzzle } from '../../engine/puzzle.ts';
import { generateRobotSlip } from '../../engine/robotSlip.ts';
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

function RobotSlipView({ seed, kit }: { seed: number; kit: ActivityKit<RobotWork> }) {
  const challenge = useMemo(() => generateRobotSlip(seed), [seed]);

  useEffect(() => {
    kit.setInstruction(strings.slipInstruction);
  }, [kit]);

  const ctrl = useFindTheSlip(kit, {
    puzzle: challenge.puzzle,
    onFixedSay: strings.slipFixedWhy,
  });

  return (
    <FindTheSlipStage
      puzzle={challenge.puzzle}
      controller={ctrl}
      kit={kit}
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
