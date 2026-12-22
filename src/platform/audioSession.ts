/**
 * Every instruction is spoken, but iPhone and iPad play a web page's sound as `ambient` by
 * default, which the silent switch mutes. `playback` plays regardless, as for a video or a
 * podcast. WebKit has had navigator.audioSession since iOS 17; other engines have none.
 * https://bugs.webkit.org/show_bug.cgi?id=237322
 */
export function playThroughSilentSwitch(navigator: object): void {
  const session: unknown = Reflect.get(navigator, 'audioSession');
  if (typeof session !== 'object' || session === null) return;
  // Reflect.set answers false instead of throwing when the engine refuses the value.
  Reflect.set(session, 'type', 'playback');
}
