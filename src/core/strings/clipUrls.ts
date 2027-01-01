/**
 * How many digits of each clip's 16-digit name a build lists. The list loads before the home
 * screen, so half a name halves it. With 10,000 clips, a string that has no clip looks as if it
 * had one about twice in a million, and that string is then silent, as it was without a clip.
 */
export const CLIP_PREFIX_LENGTH = 8;

const CLIP_FILE = /^[0-9a-f]{16}\.ogg$/;

/** Finds the URL of a clip by its file name from voiceClipName, or undefined when it has none. */
export function clipUrls(directory: string, prefixes: string): (clip: string) => string | undefined {
  const listed = new Set<string>();
  for (let at = 0; at < prefixes.length; at += CLIP_PREFIX_LENGTH) {
    listed.add(prefixes.slice(at, at + CLIP_PREFIX_LENGTH));
  }
  return (clip) =>
    CLIP_FILE.test(clip) && listed.has(clip.slice(0, CLIP_PREFIX_LENGTH)) ? `${directory}${clip}` : undefined;
}
