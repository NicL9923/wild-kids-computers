import { clipDirectory, clipNames } from 'virtual:wkc-voice-clips';

/**
 * The URLs of the voice clips in assets/voice/en/, made from their file names. The clips are
 * served as files: the content security policy blocks fetching and playing data: URLs.
 */
const clips: ReadonlySet<string> = new Set((clipNames.match(/.{16}/g) ?? []).map((name) => `${name}.ogg`));

/** The URL of a clip by its file name from voiceClipName, or undefined when it does not exist. */
export function voiceClipUrl(clip: string): string | undefined {
  return clips.has(clip) ? `${clipDirectory}${clip}` : undefined;
}
