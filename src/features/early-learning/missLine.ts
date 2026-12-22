import type { SpokenHandle } from '../../core/strings/defineStrings.ts';
import { strings as feedback } from '../../core/strings/shared/feedback.ts';

/**
 * What a wrong pick says. It names the pick first: a finger has no hover, so this is where a child
 * who taps hears what they chose. `hinted` adds "Here it is." as the answer starts to stand out.
 */
export function missLine(named: readonly SpokenHandle[], hinted: boolean): readonly SpokenHandle[] {
  if (!hinted) return [...named, feedback.tryAnother];
  return named.length === 0 ? [feedback.hereItIs] : [...named, feedback.tryAnother, feedback.hereItIs];
}
