import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build, type Rolldown } from 'vite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { voiceClips } from './voiceClipsPlugin.ts';

describe('voiceClips', () => {
  let root = '';

  beforeEach(() => {
    root = mkdtempSync(path.join(os.tmpdir(), 'wkc-voice-plugin-'));
    mkdirSync(path.join(root, 'assets/voice/en'), { recursive: true });
    writeFileSync(path.join(root, 'assets/voice/en/bbbbbbbbbbbbbbbb.ogg'), 'second');
    writeFileSync(path.join(root, 'assets/voice/en/aaaaaaaaaaaaaaaa.ogg'), 'first');
    writeFileSync(path.join(root, 'assets/voice/en/NOTICE.txt'), 'not a clip');
    writeFileSync(
      path.join(root, 'entry.js'),
      "import { clipDirectory, clipPrefixes } from 'virtual:wkc-voice-clips';\nconsole.log(clipDirectory, clipPrefixes);\n",
    );
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  async function bundle(): Promise<Rolldown.RolldownOutput['output']> {
    const result = await build({
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: [voiceClips()],
      build: { write: false, minify: false, rolldownOptions: { input: path.join(root, 'entry.js') } },
    });
    const [output] = Array.isArray(result) ? result : [result];
    if (output === undefined || !('output' in output)) throw new Error('Vite built no bundle.');
    return output.output;
  }

  it('copies each clip under its own name into the directory the code names', async () => {
    const output = await bundle();

    const assets = output.filter((file) => file.type === 'asset');
    expect(assets.map((asset) => [asset.fileName, Buffer.from(asset.source).toString()])).toEqual([
      ['assets/voice/en/aaaaaaaaaaaaaaaa.ogg', 'first'],
      ['assets/voice/en/bbbbbbbbbbbbbbbb.ogg', 'second'],
    ]);
    expect(output[0].code).toContain('./assets/voice/en/');
  });

  it('lists only the start of each clip name, with no path or extension', async () => {
    const [chunk] = await bundle();

    expect(chunk.code).toContain('"aaaaaaaabbbbbbbb"');
    expect(chunk.code).not.toContain('.ogg');
  });

  it('refuses a clip whose name it could not list', async () => {
    writeFileSync(path.join(root, 'assets/voice/en/hello.ogg'), 'hand made');

    await expect(bundle()).rejects.toThrow('hello.ogg');
  });

  it('refuses two clips whose names start alike, since the app could not tell them apart', async () => {
    writeFileSync(path.join(root, 'assets/voice/en/aaaaaaaabbbbbbbb.ogg'), 'third');

    await expect(bundle()).rejects.toThrow('start with aaaaaaaa');
  });
});
