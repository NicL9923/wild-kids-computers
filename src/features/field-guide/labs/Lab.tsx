import type { Band } from '../../../core/bands.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { Coding } from './Coding.tsx';
import { Motion, type MotionInput } from './Motion.tsx';
import { Music } from './Music.tsx';
import { Time } from './Time.tsx';
import './labs.css';

export interface LabProps {
  readonly band: Band;
  readonly speak: (handle: SpokenHandle) => void;
  /** Names a control under the pointer or focus, without cutting off what is being said. */
  readonly speakLabel: (handle: SpokenHandle) => void;
  readonly muted: boolean;
  readonly effects?: number;
  readonly checkpoint?: () => boolean;
}

export function Lab({ topic, motionInput, ...props }: LabProps & { topic: string; motionInput?: MotionInput }) {
  switch (topic) {
    case 'coding':
      return <Coding key={props.band} {...props} />;
    case 'motion':
      return <Motion key={props.band} {...props} input={motionInput} />;
    case 'music':
      return <Music key={props.band} {...props} />;
    case 'time':
      return <Time key={props.band} {...props} />;
    default:
      return null;
  }
}
