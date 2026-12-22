/**
 * True for Enter or Space repeating because the key is still held. A press acts once: a small
 * hand that rests on the key must not pick up, put down, or click over and over. Arrow keys may
 * repeat.
 */
export function isHeldPress(event: { readonly key: string; readonly repeat: boolean }): boolean {
  return event.repeat && (event.key === 'Enter' || event.key === ' ');
}
