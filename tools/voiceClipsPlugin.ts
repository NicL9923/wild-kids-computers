import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { CLIP_PREFIX_LENGTH } from '../src/core/strings/clipUrls.ts';

/**
 * Puts the voice clips into a build as plain files and tells the app their names.
 *
 * A clip's file name is already a hash, so a build needs no URL table: the app makes each URL from
 * the name. Listing 2,000 bundled URLs cost a quarter of a megabyte of the first script. The list
 * holds only the start of each name, which is enough to tell which strings have a clip.
 *
 * English and Spanish use separate virtual modules so English startup never loads Spanish clip
 * names.
 */

const ENGLISH_MODULE_ID = 'virtual:wkc-voice-clips';
const SPANISH_MODULE_ID = 'virtual:wkc-voice-clips-es';
const ENGLISH_DIR = 'assets/voice/en';
const SPANISH_DIR = 'assets/voice/es';
const RESOLVED_ENGLISH = `\0${ENGLISH_MODULE_ID}`;
const RESOLVED_SPANISH = `\0${SPANISH_MODULE_ID}`;
const CLIP_NAME = /^([0-9a-f]{16})\.ogg$/;

function startOf(name: string): string {
  return name.slice(0, CLIP_PREFIX_LENGTH);
}

/** The names of the clips in `directory`, without their extension. Throws for any other .ogg file. */
function clipNamesIn(directory: string, relativeDir: string, allowMissing: boolean): string[] {
  if (!existsSync(directory)) {
    if (allowMissing) return [];
    throw new Error(`${relativeDir} does not exist.`);
  }
  const names = readdirSync(directory)
    .filter((file) => file.endsWith('.ogg'))
    .toSorted()
    .map((file) => {
      const name = CLIP_NAME.exec(file)?.[1];
      if (name === undefined) throw new Error(`${relativeDir}/${file} is not named as a voice clip.`);
      return name;
    });
  // The app sees only the start of each name. Two clips that share it would hide a missing one.
  const shared = names.find((name, index) => index > 0 && startOf(name) === startOf(names[index - 1] ?? ''));
  if (shared !== undefined) {
    throw new Error(
      `Two clips in ${relativeDir} start with ${startOf(shared)}. Reword one of their strings, or raise CLIP_PREFIX_LENGTH.`,
    );
  }
  return names;
}

export function voiceClips(): Plugin {
  let enDirectory = '';
  let esDirectory = '';
  let building = false;

  return {
    name: 'wkc-voice-clips',
    configResolved(config) {
      enDirectory = path.resolve(config.root, ENGLISH_DIR);
      esDirectory = path.resolve(config.root, SPANISH_DIR);
      building = config.command === 'build';
    },
    resolveId(id) {
      if (id === ENGLISH_MODULE_ID) return RESOLVED_ENGLISH;
      if (id === SPANISH_MODULE_ID) return RESOLVED_SPANISH;
      return undefined;
    },
    load(id) {
      const isEnglish = id === RESOLVED_ENGLISH;
      const isSpanish = id === RESOLVED_SPANISH;
      if (!isEnglish && !isSpanish) return undefined;
      const directory = isEnglish ? enDirectory : esDirectory;
      const relativeDir = isEnglish ? ENGLISH_DIR : SPANISH_DIR;
      const names = clipNamesIn(directory, relativeDir, isSpanish);
      // The dev server serves the repository root, so the same URL works there without a copy.
      if (building) {
        for (const name of names) {
          const file = `${name}.ogg`;
          this.emitFile({
            type: 'asset',
            fileName: `${relativeDir}/${file}`,
            source: readFileSync(path.join(directory, file)),
          });
        }
      }
      return [
        `export const clipDirectory = ${JSON.stringify(`./${relativeDir}/`)};`,
        `export const clipPrefixes = ${JSON.stringify(names.map(startOf).join(''))};`,
      ].join('\n');
    },
    configureServer(server) {
      // A clip made while the server runs must reach the list at the next reload, or its string
      // stays silent. No forced reload: the generator adds clips by the hundred.
      const refresh = (file: string) => {
        const dir = path.dirname(file);
        const resolved = dir === enDirectory ? RESOLVED_ENGLISH : dir === esDirectory ? RESOLVED_SPANISH : undefined;
        if (resolved === undefined) return;
        const module = server.moduleGraph.getModuleById(resolved);
        if (module !== undefined) server.moduleGraph.invalidateModule(module);
      };
      server.watcher.add(enDirectory);
      server.watcher.add(esDirectory);
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}
