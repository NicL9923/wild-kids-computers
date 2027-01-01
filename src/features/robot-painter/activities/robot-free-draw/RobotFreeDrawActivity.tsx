import { useState } from 'react';
import { ModeSwitchBar } from '../../../../activityShell/deeper/index.ts';
import type { ActivityProps } from '../../../../activityShell/kit.ts';
import { isBandAtLeast } from '../../../../core/bands.ts';
import type { FreeMode } from '../../engine/freeMode.ts';
import type { RobotWork } from '../../savedWork.ts';
import { RobotPainter } from '../../screen/RobotPainter.tsx';
import { RobotPuzzleMaker } from './RobotPuzzleMaker.tsx';
import { strings } from './strings.ts';
import './robotDeeper.css';

/**
 * Free play with the robot: no goal, and "paint it" takes the drawing to the paint studio.
 * From age 6 up, children can also switch to "Make one for someone" to build a robot puzzle
 * saved on this device for someone in the room to solve.
 */
export default function RobotFreeDrawActivity({ level, band, kit }: ActivityProps<FreeMode, RobotWork>) {
  const canMake = isBandAtLeast(band, 'band-6-8');
  const [mode, setMode] = useState<'play' | 'make'>('play');

  if (!canMake) {
    return <RobotPainter mode={{ kind: 'free', free: level }} band={band} kit={kit} />;
  }

  if (mode === 'make') {
    return (
      <div className='rpd-wrap'>
        <RobotPuzzleMaker
          kit={kit}
          header={<ModeSwitchBar mode={mode} onChange={setMode} playLabel={strings.modeDraw} />}
        />
      </div>
    );
  }

  return (
    <div className='rpd-wrap'>
      <div className='rpd-mode-row'>
        <ModeSwitchBar mode={mode} onChange={setMode} playLabel={strings.modeDraw} />
      </div>
      <div className='rpd-body'>
        <RobotPainter mode={{ kind: 'free', free: level }} band={band} kit={kit} />
      </div>
    </div>
  );
}
