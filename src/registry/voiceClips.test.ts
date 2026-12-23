import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { voiceClipUrl } from './voiceClips.ts';

const clips = readdirSync('assets/voice/en').filter((file) => file.endsWith('.ogg'));

describe('voiceClipUrl', () => {
  it('gives every clip a URL, relative to the page, that serves its file', () => {
    expect(clips.length).toBeGreaterThan(0);
    const missing = clips.filter((clip) => {
      const url = voiceClipUrl(clip);
      return url === undefined || !url.startsWith('./') || !url.endsWith(`/${clip}`) || !existsSync(path.resolve(url));
    });
    expect(missing).toEqual([]);
  });

  it.each(['0000000000000000.ogg', '', 'aaaa.ogg', `${clips[0] ?? ''}x`, clips[0]?.slice(1) ?? ''])(
    'gives no URL for %j, which is no clip',
    (name) => {
      expect(voiceClipUrl(name)).toBeUndefined();
    },
  );
});
