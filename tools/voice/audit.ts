import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DEFAULT_PROCESS_OPTIONS } from './audioProcessing.ts';
import { leadInsFor, loadKokoro, type Synthesizer } from './kokoro.ts';
import { renderClip, type ClipRequest } from './render.ts';
import { CLIP_DIR, SPOKEN_LIST_PATH, spokenListSchema } from './spokenList.ts';

/**
 * `npm run voice:audit`. Checks every committed clip against what the generator makes now: it
 * renders each speech again with each lead-in and compares the length with the committed clip's.
 * A clip that matches none was made differently, for example cut after its first word. Run it
 * after changing the lead-in cut or a letter recipe.
 *
 * The clips it lists can be made again with `npm run voice:generate -- --redo <names>`.
 */

/**
 * ffprobe reports an Opus clip 6.5 ms longer than the samples encoded. A first word is 150 ms or
 * more, so 20 ms tells a clip cut elsewhere from that offset.
 */
const TOLERANCE_MS = 20;

function committedMs(file: string): number {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {
    encoding: 'utf8',
  });
  return Number(out.trim()) * 1000;
}

/** The clip's length with each lead-in that the cut accepts, and the errors of those it refuses. */
async function lengthsNow(clip: ClipRequest, synthesizer: Synthesizer) {
  const lengths: number[] = [];
  const refused: string[] = [];
  for (const leadIn of leadInsFor(clip.speech)) {
    try {
      const { samples } = await renderClip(clip, synthesizer, leadIn);
      lengths.push((samples.length / DEFAULT_PROCESS_OPTIONS.sampleRate) * 1000);
    } catch (error) {
      refused.push(error instanceof Error ? error.message : String(error));
    }
  }
  return { lengths, refused };
}

async function main(): Promise<void> {
  const list = spokenListSchema.parse(JSON.parse(readFileSync(SPOKEN_LIST_PATH, 'utf8')));
  const synthesizer = await loadKokoro(list.profile);

  const differ: string[] = [];
  const missing: string[] = [];
  for (const [index, clip] of list.clips.entries()) {
    const file = path.join(CLIP_DIR, clip.clip);
    if (!existsSync(file)) {
      missing.push(clip.speech);
      continue;
    }
    const { lengths, refused } = await lengthsNow(clip, synthesizer);
    const actualMs = committedMs(file);
    if (!lengths.some((ms) => Math.abs(ms - actualMs) <= TOLERANCE_MS)) {
      const now = lengths.length > 0 ? lengths.map((ms) => `${ms.toFixed(0)} ms`).join(' or ') : refused[0];
      differ.push(`${clip.clip} "${clip.speech}": committed ${actualMs.toFixed(0)} ms, made now ${now ?? ''}`);
    }
    if ((index + 1) % 100 === 0) console.log(`${String(index + 1)}/${String(list.clips.length)} audited`);
  }

  console.log(`${String(list.clips.length)} clips audited with a tolerance of ${String(TOLERANCE_MS)} ms.`);
  console.log(`${String(differ.length)} differ from the committed clip:`);
  for (const line of differ) console.log(`  ${line}`);
  if (missing.length > 0) console.log(`${String(missing.length)} have no committed clip; run npm run voice:generate.`);
  if (differ.length > 0) process.exitCode = 1;
}

await main();
