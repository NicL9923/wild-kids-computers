import { existsSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { IN_ENGLISH_SPOKEN_ES, FIELD_GUIDE_SPOKEN_ES } from '../../src/app/i18n/spanishMarks.ts';
import { voiceProfileFor } from '../../src/core/strings/voice.ts';
import { spanishCatalogs } from '../../src/registry/spanishBundle.ts';
import { spokenStrings } from '../../src/registry/strings.ts';
import { clipDirFor } from '../voice/spokenList.ts';
import { checkVoiceClips, type SpokenString } from '../voiceCheck.ts';

function markToSpoken(handle: typeof IN_ENGLISH_SPOKEN_ES): SpokenString {
  return {
    id: handle.id,
    speech: handle.inline?.es?.speech ?? handle.inline?.es?.text ?? handle.speech,
  };
}

function spanishSpokenStrings(): SpokenString[] {
  const fromCatalogs = spanishCatalogs.flatMap((source) =>
    source.catalog.entries
      .filter((entry) => entry.kind === 'spoken')
      .map((entry) => ({ id: entry.id, speech: entry.speech ?? entry.text })),
  );
  return [...fromCatalogs, markToSpoken(IN_ENGLISH_SPOKEN_ES), markToSpoken(FIELD_GUIDE_SPOKEN_ES)];
}

// `npm run check:voice`: every spoken string has a clip, every clip belongs to a string, and no
// two texts share a clip name. Both languages are always checked. A Spanish line without a clip
// falls back to English in the middle of a Spanish screen, so a build must never ship without one.
it.each(['en', 'es'] as const)('has exactly one clip for every spoken string in %s', (lang) => {
  const clipDir = clipDirFor(lang);
  const strings = lang === 'es' ? spanishSpokenStrings() : spokenStrings;
  const files = existsSync(clipDir) ? readdirSync(clipDir).filter((file) => file !== 'LICENSES.json') : [];
  const problems = checkVoiceClips(strings, files, voiceProfileFor(lang));
  expect(problems.map((problem) => `[${problem.rule}] ${problem.detail}`)).toEqual([]);
});
