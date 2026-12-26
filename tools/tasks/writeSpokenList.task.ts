import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { FIELD_GUIDE_SPOKEN_ES, IN_ENGLISH_SPOKEN_ES } from '../../src/app/i18n/spanishMarks.ts';
import { voiceProfileFor } from '../../src/core/strings/voice.ts';
import { spanishCatalogs } from '../../src/registry/spanishBundle.ts';
import { spokenStrings } from '../../src/registry/strings.ts';
import { parseVoiceLang, spokenListPathFor, type SpokenList } from '../voice/spokenList.ts';
import { planClips } from '../voiceCheck.ts';

// Run by `npm run voice:generate` before the generator. Writes every spoken string, grouped by
// clip, for tools/voice/generate.ts to read with plain Node. Set WKC_VOICE_LANG=es for Spanish.
it('writes the spoken string list for the voice generator', () => {
  const lang = parseVoiceLang(process.argv);
  const profile = voiceProfileFor(lang);
  const outPath = spokenListPathFor(lang);
  const strings =
    lang === 'es'
      ? [
          ...spanishCatalogs.flatMap((source) =>
            source.catalog.entries
              .filter((entry) => entry.kind === 'spoken')
              .map((entry) => ({
                id: entry.id,
                text: entry.text,
                speech: entry.speech ?? entry.text,
              })),
          ),
          ...[IN_ENGLISH_SPOKEN_ES, FIELD_GUIDE_SPOKEN_ES].map((handle) => {
            const es = handle.inline?.es;
            return { id: handle.id, text: es?.text ?? handle.text, speech: es?.speech ?? es?.text ?? handle.speech };
          }),
        ]
      : spokenStrings;
  const { clips, collisions } = planClips(strings, profile);
  expect(collisions).toEqual([]);
  const textById = new Map(strings.map((handle) => [handle.id, handle.text]));
  const list: SpokenList = {
    ...(lang === 'en' ? {} : { lang }),
    profile,
    clips: clips.map((plan) => {
      const firstId = plan.ids[0];
      const text = firstId === undefined ? undefined : textById.get(firstId);
      return { ...plan, ids: [...plan.ids], ...(text === undefined ? {} : { text }) };
    }),
  };
  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(list, null, 2)}\n`);
  console.log(`Wrote ${String(clips.length)} clips for ${String(strings.length)} ${lang} spoken strings.`);
});
