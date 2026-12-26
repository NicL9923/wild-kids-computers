import { clipDirectory, clipNames } from 'virtual:wkc-voice-clips-es';

/**
 * The URLs of the Spanish voice clips in assets/voice/es/, loaded lazily only when Spanish is
 * chosen. Empty until Spanish clips are generated.
 */
const clips: ReadonlySet<string> = new Set((clipNames.match(/.{16}/g) ?? []).map((name) => `${name}.ogg`));

/** The URL of a Spanish clip by its file name from voiceClipName, or undefined when it does not exist. */
export function voiceClipUrlEs(clip: string): string | undefined {
  return clips.has(clip) ? `${clipDirectory}${clip}` : undefined;
}
