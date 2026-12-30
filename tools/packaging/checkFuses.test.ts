import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { type FuseConfig, FuseState, FuseV1Options, FuseVersion, getCurrentFuseWire } from '@electron/fuses';
import { afterEach, describe, expect, it } from 'vitest';
import { EXPECTED_FUSES, fuseProblems } from './checkFuses.ts';

// @electron/fuses 2.1.3 declares SENTINEL in index.d.ts without re-exporting it from index.js.
const SENTINEL = 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX';

function expectedWire(): FuseConfig<FuseState> {
  const wire: FuseConfig<FuseState> = { version: FuseVersion.V1 };
  for (const [option, enabled] of Object.values(EXPECTED_FUSES)) {
    wire[option] = enabled ? FuseState.ENABLE : FuseState.DISABLE;
  }
  return wire;
}

const ALL_V1_OPTIONS = [
  FuseV1Options.RunAsNode,
  FuseV1Options.EnableCookieEncryption,
  FuseV1Options.EnableNodeOptionsEnvironmentVariable,
  FuseV1Options.EnableNodeCliInspectArguments,
  FuseV1Options.EnableEmbeddedAsarIntegrityValidation,
  FuseV1Options.OnlyLoadAppFromAsar,
  FuseV1Options.LoadBrowserProcessSpecificV8Snapshot,
  FuseV1Options.GrantFileProtocolExtraPrivileges,
  FuseV1Options.WasmTrapHandlers,
] as const;

function fakeBinaryBuffer(wire: FuseConfig<FuseState>): Buffer {
  const bytes = Buffer.alloc(ALL_V1_OPTIONS.length, FuseState.DISABLE);
  for (const option of ALL_V1_OPTIONS) {
    const state = wire[option];
    if (state !== undefined) bytes[option] = state;
  }
  return Buffer.concat([
    Buffer.from('fake-header-'),
    Buffer.from(SENTINEL),
    Buffer.from([Number(wire.version), ALL_V1_OPTIONS.length]),
    bytes,
    Buffer.from('-fake-trailer'),
  ]);
}

function parseElectronBuilderFuses(yaml: string): Map<string, boolean> {
  const lines = yaml.split('\n');
  const start = lines.findIndex((line) => line.trim() === 'electronFuses:');
  if (start === -1) throw new Error('electron-builder.yml has no electronFuses section');
  const fuses = new Map<string, boolean>();
  for (const raw of lines.slice(start + 1)) {
    if (raw.trim() === '' || raw.trimStart().startsWith('#')) continue;
    if (!raw.startsWith('  ')) break;
    const match = /^\s+(\w+):\s*(true|false)\s*$/.exec(raw);
    if (match === null) throw new Error(`unexpected electronFuses line: ${raw}`);
    const key = match[1];
    const value = match[2];
    if (key === undefined || value === undefined) continue;
    fuses.set(key, value === 'true');
  }
  return fuses;
}

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'wkc-fuses-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

describe('fuseProblems', () => {
  it('passes when every expected fuse matches', () => {
    expect(fuseProblems(expectedWire())).toEqual([]);
  });

  it('ignores fuses outside the expected set', () => {
    const wire = expectedWire();
    wire[FuseV1Options.LoadBrowserProcessSpecificV8Snapshot] = FuseState.ENABLE;
    wire[FuseV1Options.WasmTrapHandlers] = FuseState.REMOVED;
    expect(fuseProblems(wire)).toEqual([]);
  });

  it('fails when the wire version is not V1', () => {
    expect(fuseProblems({ ...expectedWire(), version: '2' })).toEqual(['unsupported fuse wire version: 2']);
  });

  it.each(Object.entries(EXPECTED_FUSES))('fails when %s is flipped', (name, [option, enabled]) => {
    const wire = expectedWire();
    wire[option] = enabled ? FuseState.DISABLE : FuseState.ENABLE;
    expect(fuseProblems(wire)).toEqual([
      `fuse ${name} is ${enabled ? 'disabled' : 'enabled'}, expected ${enabled ? 'enabled' : 'disabled'}`,
    ]);
  });

  it('fails when a fuse is missing, removed, or inherited', () => {
    const wire = expectedWire();
    delete wire[FuseV1Options.RunAsNode];
    wire[FuseV1Options.EnableCookieEncryption] = FuseState.REMOVED;
    wire[FuseV1Options.OnlyLoadAppFromAsar] = FuseState.INHERIT;
    expect(fuseProblems(wire)).toEqual([
      'fuse runAsNode is missing, expected disabled',
      'fuse enableCookieEncryption is removed, expected enabled',
      'fuse onlyLoadAppFromAsar is inherit, expected enabled',
    ]);
  });

  it('matches electron-builder.yml exactly', () => {
    const yaml = readFileSync(path.resolve(import.meta.dirname, '..', '..', 'electron-builder.yml'), 'utf8');
    const configured = parseElectronBuilderFuses(yaml);
    // resetAdHocDarwinSignature is a build-time signing option, not a fuse bit.
    configured.delete('resetAdHocDarwinSignature');
    const expected = new Map(Object.entries(EXPECTED_FUSES).map(([name, [, enabled]]) => [name, enabled]));
    expect(configured).toEqual(expected);
  });

  it('reads a real fuse wire with @electron/fuses from a binary and a macOS .app bundle', async () => {
    const dir = makeTempDir();
    const binary = path.join(dir, 'wild-kids-computers');
    writeFileSync(binary, fakeBinaryBuffer(expectedWire()));
    expect(fuseProblems(await getCurrentFuseWire(binary))).toEqual([]);

    const flipped = expectedWire();
    flipped[FuseV1Options.OnlyLoadAppFromAsar] = FuseState.DISABLE;
    const appBundle = path.join(dir, 'Wild Kids - Computers.app');
    const frameworkDir = path.join(appBundle, 'Contents', 'Frameworks', 'Electron Framework.framework');
    mkdirSync(frameworkDir, { recursive: true });
    writeFileSync(path.join(frameworkDir, 'Electron Framework'), fakeBinaryBuffer(flipped));
    expect(fuseProblems(await getCurrentFuseWire(appBundle))).toEqual([
      'fuse onlyLoadAppFromAsar is disabled, expected enabled',
    ]);
  });
});
