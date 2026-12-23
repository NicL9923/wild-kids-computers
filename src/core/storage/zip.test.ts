import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readZip, writeZip } from './zip.ts';

const text = (value: string) => new TextEncoder().encode(value);
const TIME = new Date(2026, 11, 22, 14, 5, 30).getTime();
const sample = () =>
  writeZip(
    [
      { name: 'manifest.json', bytes: text('{"a":1}') },
      { name: 'children/ada/settings.json', bytes: text('settings') },
      { name: 'empty', bytes: new Uint8Array() },
    ],
    TIME,
  );

/** The sample with one little-endian number at `at`, counted from the end when negative, replaced. */
function patched(at: number, value: number, width: 2 | 4 = 2): Uint8Array {
  const zip = sample();
  const view = new DataView(zip.buffer);
  const offset = at < 0 ? zip.length + at : at;
  if (width === 2) view.setUint16(offset, value, true);
  else view.setUint32(offset, value, true);
  return zip;
}

/** Where the central directory of the sample starts. */
const DIRECTORY = new DataView(sample().buffer).getUint32(sample().length - 6, true);

describe('writeZip and readZip', () => {
  it('reads back every entry', () => {
    const entries = readZip(sample());
    expect([...(entries?.keys() ?? [])]).toEqual(['manifest.json', 'children/ada/settings.json', 'empty']);
    expect(entries?.get('children/ada/settings.json')).toEqual(text('settings'));
    expect(readZip(writeZip([], TIME))).toEqual(new Map());
  });

  it.each([
    ['nothing', new Uint8Array()],
    ['another file', text('PK but not a zip at all, only some text')],
    ['a cut-off file', sample().subarray(0, -1)],
    ['bytes after the end', Uint8Array.from([...sample(), 0])],
    ['a compressed entry', patched(DIRECTORY + 10, 8)],
    ['an encrypted entry', patched(DIRECTORY + 8, 1)],
    ['a damaged entry', patched(30 + 'manifest.json'.length, 0xffff)],
    ['a size past the end', patched(DIRECTORY + 24, 0x7fffffff, 4)],
    ['an entry pointing into another', patched(DIRECTORY + 42, 10, 4)],
    ['a wrong entry count', patched(-12, 2)],
    ['a directory that moved', patched(-6, 4, 4)],
  ])('refuses %s', (_label, zip) => {
    expect(readZip(zip)).toBeNull();
  });

  it('refuses a name used twice', () => {
    const entry = { name: 'a', bytes: text('1') };
    expect(readZip(writeZip([entry, entry], TIME))).toBeNull();
  });

  // An adult may open a backup to get at the pictures, so another tool must read it.
  it.runIf(process.platform === 'linux')('writes a ZIP that unzip accepts', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'wkc-zip-'));
    try {
      const file = path.join(dir, 'sample.zip');
      writeFileSync(file, sample());
      expect(execFileSync('unzip', ['-tq', file]).toString()).toMatch(/No errors/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
