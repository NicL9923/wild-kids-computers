import { clipDirectory, clipPrefixes } from 'virtual:wkc-voice-clips';
import { clipUrls } from '../core/strings/clipUrls.ts';

/**
 * The URL of an English voice clip by its file name. The clips are served as files: the content
 * security policy blocks fetching and playing data: URLs.
 */
export const voiceClipUrl = clipUrls(clipDirectory, clipPrefixes);
