import type { ComponentType } from 'react';
import type { SfxName } from '../../../audio/sfx/sfxNames.ts';
import type { Band } from '../../../core/bands.ts';
import type { TopicId } from '../../../core/curriculum/topicIds.ts';
import type { SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { Coding } from './Coding.tsx';
import { Motion, type MotionInput } from './Motion.tsx';
import { Music } from './Music.tsx';
import { Time } from './Time.tsx';
import './labs.css';

export interface LabProps {
  readonly band: Band;
  /** Fixes what a lab makes up, such as the Coding lab's gardens. */
  readonly seed: number;
  readonly speak: (handle: SpokenHandle) => void;
  /** Names a control under the pointer or focus, without cutting off what is being said. */
  readonly speakLabel: (handle: SpokenHandle) => void;
  /** Optional sound-effect trigger for shared interactions such as `useCarry`. */
  readonly play?: ((name: SfxName) => void) | undefined;
  /** Resolves once the voice has finished, so a lab's own sounds never cover an instruction. */
  readonly speechSettled?: (() => Promise<void>) | undefined;
  /** Gives the host the instruction to show, with its replay control. Must be stable. */
  readonly show: (prompt: SpokenHandle) => void;
  readonly muted: boolean;
  readonly effects?: number;
  readonly checkpoint?: (() => boolean) | undefined;
  readonly motionInput?: MotionInput | undefined;
}

/** The topics with something to play with. A misspelled id does not compile. */
export const labs = {
  coding: Coding,
  motion: Motion,
  music: Music,
  time: Time,
} satisfies Partial<Record<TopicId, ComponentType<LabProps>>>;

export type LabTopic = keyof typeof labs;

export function hasLab(topic: TopicId): topic is TopicId & LabTopic {
  return Object.hasOwn(labs, topic);
}

export function Lab({ topic, ...props }: LabProps & { topic: LabTopic }) {
  const Play = labs[topic];
  return <Play key={props.band} {...props} />;
}
