import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { strings } from '../../src/core/strings/shared/letterSounds.ts';
import { voiceClipName } from '../../src/core/strings/voice.ts';
import { heldSoundProblems } from '../../tools/voice/heldSound.ts';
import { LETTER_RECIPES } from '../../tools/voice/letterSounds.ts';

const RATE = 24_000;

/** The strings whose sound can be held, such as "mmm" and "sss". */
const held = Object.values(strings).filter((handle) => {
  const kind = LETTER_RECIPES[handle.id]?.kind;
  return kind === 'held' || kind === 'buzz';
});

// The clips as committed, decoded as the app decodes them.
test('every held letter sound is held, with no vowel after it', async ({ page }) => {
  expect(held.map((handle) => handle.key)).toEqual(['f', 'l', 'm', 'n', 's', 'v', 'z', 'sh', 'th']);
  const problems: string[] = [];
  for (const handle of held) {
    if (handle.kind !== 'spoken') continue;
    const bytes = await readFile(path.resolve('assets/voice/en', voiceClipName(handle.speech)));
    const samples = await page.evaluate(
      async ({ data, rate }) => {
        const encoded = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
        const audio = await new OfflineAudioContext(1, 1, rate).decodeAudioData(encoded.buffer);
        return Array.from(audio.getChannelData(0));
      },
      { data: bytes.toString('base64'), rate: RATE },
    );
    problems.push(...heldSoundProblems(Float32Array.from(samples), RATE).map((problem) => `${handle.key}: ${problem}`));
  }
  expect(problems).toEqual([]);
});
