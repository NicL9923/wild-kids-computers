import { clipDirectory, clipPrefixes } from 'virtual:wkc-voice-clips-es';
import { clipUrls } from '../core/strings/clipUrls.ts';

/** The URL of a Spanish voice clip by its file name. Loaded only when Spanish is chosen. */
export const voiceClipUrlEs = clipUrls(clipDirectory, clipPrefixes);
