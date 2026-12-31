import { describe, expect, it } from 'vitest';
import { strings as activityShellStrings } from '../../activityShell/strings.ts';
import { strings as homeStrings } from './strings.ts';

describe('home map area names', () => {
  it('matches the spoken and displayed title on each activity area screen', () => {
    expect(homeStrings['place-early-learning'].text).toBe(activityShellStrings['early-learning'].text);
    expect(homeStrings['place-early-learning-older'].text).toBe(activityShellStrings['early-learning-older'].text);
    expect(homeStrings['place-toy-desktop'].text).toBe(activityShellStrings['toy-desktop'].text);
    expect(homeStrings['place-computer-skills'].text).toBe(activityShellStrings['computer-skills'].text);
    expect(homeStrings['place-robot-painter'].text).toBe(activityShellStrings['robot-painter'].text);
    expect(homeStrings['place-life-prep'].text).toBe(activityShellStrings['life-prep'].text);
  });
});
