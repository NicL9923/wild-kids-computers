import type { KeyboardEvent } from 'react';

/**
 * A held Enter clicks a button again with every key repeat. On a button where each click is an
 * answer, only the first one counts.
 */
export function ignoreHeldEnter(event: KeyboardEvent): void {
  if (event.repeat && event.key === 'Enter') event.preventDefault();
}
