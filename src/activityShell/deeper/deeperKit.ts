import type { ActivityKit } from '../kit.ts';

/**
 * The state-independent slice of `ActivityKit` that shared deeper-play hooks and views need.
 * Accepting this slice avoids invariance on `kit.state`, so both stateless (`ActivityKit<never>`)
 * and stateful (`ActivityKit<MyState>`) activities can pass their `kit` directly.
 */
export type DeeperKit = Pick<
  ActivityKit,
  | 'scope'
  | 'clock'
  | 'speak'
  | 'speakSequence'
  | 'speakLabel'
  | 'setInstruction'
  | 'play'
  | 'feedback'
  | 'hint'
  | 'roundComplete'
  | 'checkpoint'
  | 'recordPractice'
>;
