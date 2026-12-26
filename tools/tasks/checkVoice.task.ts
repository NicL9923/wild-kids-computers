import { existsSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { IN_ENGLISH_SPOKEN_ES, FIELD_GUIDE_SPOKEN_ES } from '../../src/app/i18n/spanishMarks.ts';
import { voiceProfileFor } from '../../src/core/strings/voice.ts';
import { spanishCatalogs } from '../../src/registry/spanishBundle.ts';
import { spokenStrings } from '../../src/registry/strings.ts';
import { clipDirFor, parseVoiceLang } from '../voice/spokenList.ts';
import { checkVoiceClips, type SpokenString } from '../voiceCheck.ts';

function spanishSpokenStrings(): SpokenString[] {
  const fromCatalogs = spanishCatalogs.flatMap((source) =>
    source.catalog.entries
      .filter((entry) => entry.kind === 'spoken')
      .map((entry) => ({ id: entry.id, speech: entry.speech ?? entry.text })),
  );
  return [
    ...fromCatalogs,
    { id: IN_ENGLISH_SPOKEN_ES.id, speech: IN_ENGLISH_SPOKEN_ES.speech },
    { id: FIELD_GUIDE_SPOKEN_ES.id, speech: FIELD_GUIDE_SPOKEN_ES.speech },
  ];
}

// `npm run check:voice`: every spoken string has a clip, every clip belongs to a string, and no
// two texts share a clip name. Set WKC_VOICE_LANG=es to check Spanish clips.
it('has exactly one clip for every spoken string', () => {
  const lang = parseVoiceLang(process.argv);
  const clipDir = clipDirFor(lang);
  const profile = voiceProfileFor(lang);
  const strings = lang === 'es' ? spanishSpokenStrings() : spokenStrings;
  const files = existsSync(clipDir) ? readdirSync(clipDir).filter((file) => file !== 'LICENSES.json') : [];
  const problems = checkVoiceClips(strings, files, profile);
  expect(problems.map((problem) => `[${problem.rule}] ${problem.detail}`)).toEqual([]);
});
