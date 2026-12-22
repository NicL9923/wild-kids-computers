import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

/**
 * Puts the voice clips into a build as plain files and tells the app their names.
 *
 * A clip's file name is already a hash, so a build needs no URL table: the app makes each URL from
 * the name. Listing 2,000 bundled URLs cost a quarter of a megabyte of the first script.
 */

const CLIP_DIRECTORY = 'assets/voice/en';
const MODULE_ID = 'virtual:wkc-voice-clips';
const RESOLVED_ID = `\0${MODULE_ID}`;
const CLIP_NAME = /^([0-9a-f]{16})\.ogg$/;

/** The names of the clips in `directory`, without their extension. Throws for any other .ogg file. */
function clipNamesIn(directory: string): string[] {
  return readdirSync(directory)
    .filter((file) => file.endsWith('.ogg'))
    .toSorted()
    .map((file) => {
      const name = CLIP_NAME.exec(file)?.[1];
      if (name === undefined) throw new Error(`${CLIP_DIRECTORY}/${file} is not named as a voice clip.`);
      return name;
    });
}

export function voiceClips(): Plugin {
  let directory = '';
  let building = false;

  return {
    name: 'wkc-voice-clips',
    configResolved(config) {
      directory = path.resolve(config.root, CLIP_DIRECTORY);
      building = config.command === 'build';
    },
    resolveId: (id) => (id === MODULE_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      const names = clipNamesIn(directory);
      // The dev server serves the repository root, so the same URL works there without a copy.
      if (building) {
        for (const name of names) {
          const file = `${name}.ogg`;
          this.emitFile({
            type: 'asset',
            fileName: `${CLIP_DIRECTORY}/${file}`,
            source: readFileSync(path.join(directory, file)),
          });
        }
      }
      return [
        `export const clipDirectory = ${JSON.stringify(`./${CLIP_DIRECTORY}/`)};`,
        `export const clipNames = ${JSON.stringify(names.join(''))};`,
      ].join('\n');
    },
    configureServer(server) {
      // A clip made while the server runs must reach the list at the next reload, or its string
      // stays silent. No forced reload: the generator adds clips by the hundred.
      const refresh = (file: string) => {
        const module = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (path.dirname(file) === directory && module !== undefined) server.moduleGraph.invalidateModule(module);
      };
      server.watcher.add(directory);
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}
