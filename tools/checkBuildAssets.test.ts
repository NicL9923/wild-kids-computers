import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { findForeignBuildFiles, findStartupOverBudget } from './checkBuildAssets.ts';

const bytes = (text: string) => new TextEncoder().encode(text);
const file = (name: string, text: string) => ({ path: name, bytes: bytes(text) });
const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function makeTempBuildDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'wkc-build-assets-'));
  tempDirs.push(dir);
  return dir;
}

describe('findForeignBuildFiles', () => {
  const assets = [{ path: 'emoji/fox.svg', bytes: bytes('<svg>fox</svg>') }];

  it('accepts a renamed copy of an asset and ignores code', () => {
    const build = [
      { path: 'assets/fox-a1b2c3.svg', bytes: bytes('<svg>fox</svg>') },
      { path: 'assets/index-9f8e.js', bytes: bytes('console.log(1)') },
      { path: 'assets/index-9f8e.css', bytes: bytes('body{}') },
      { path: 'index.html', bytes: bytes('<html>') },
    ];
    expect(findForeignBuildFiles(build, assets)).toEqual([]);
  });

  it('reports a non-code file whose content matches no asset', () => {
    const build = [
      { path: 'assets/logo-123.png', bytes: bytes('png') },
      { path: 'assets/fox-a1b2c3.svg', bytes: bytes('<svg>changed</svg>') },
    ];
    expect(findForeignBuildFiles(build, assets)).toEqual(['assets/fox-a1b2c3.svg', 'assets/logo-123.png']);
  });

  it('accepts the generated notices at the build root only', () => {
    const notices = { path: 'third-party-notices.txt', bytes: bytes('notices') };
    const elsewhere = { path: 'assets/third-party-notices.txt', bytes: bytes('notices') };
    expect(findForeignBuildFiles([notices, elsewhere], assets)).toEqual(['assets/third-party-notices.txt']);
  });

  it('treats an upper-case code extension as code', () => {
    expect(findForeignBuildFiles([{ path: 'X.JS', bytes: bytes('x') }], assets)).toEqual([]);
  });
});

describe('findStartupOverBudget', () => {
  // The home screen loads the entry and one preload; the area screen adds two chunks of its own.
  const build = [
    file(
      'index.html',
      '<script type="module" src="./assets/index-a1.js"></script><link rel="modulepreload" href="./assets/shared-b2.js">',
    ),
    file('assets/index-a1.js', 'import"./shared-b2.js";const later=()=>import("./Paint-e5.js");'),
    file('assets/shared-b2.js', 'export const x=1;'),
    file('assets/AreaScreen-c3.js', 'import{x}from"./shared-b2.js";import{t}from"./Tile-d4.js";'),
    file('assets/Tile-d4.js', 'export const t=1;'),
    file('assets/Paint-e5.js', 'export const p=1;'),
  ];
  const roomy = { homeFiles: 2, homeBytes: 1000, areaFiles: 2 };

  it('counts static imports only, and the area screen only for what the home screen lacks', () => {
    expect(findStartupOverBudget(build, roomy)).toEqual([]);
  });

  it('reports each budget the build goes over', () => {
    expect(findStartupOverBudget(build, { homeFiles: 1, homeBytes: 10, areaFiles: 1 })).toEqual([
      'The home screen loads 2 script files; the budget is 1.',
      expect.stringMatching(/^The home screen loads \d+ bytes of script; the budget is 10\.$/),
      'The first area screen loads 2 more script files; the budget is 1.',
    ]);
  });

  it('reports a build with no area screen chunk, rather than measure nothing', () => {
    const renamed = build.filter((entry) => !entry.path.includes('AreaScreen'));
    expect(findStartupOverBudget(renamed, roomy)).toEqual(['The build has no AreaScreen chunk to measure.']);
  });
});

describe('checkBuildAssets CLI', () => {
  it('checks a custom build directory passed as an argument', () => {
    const dir = makeTempBuildDir();
    writeFileSync(path.join(dir, 'index.html'), '<html></html>');
    writeFileSync(path.join(dir, 'third-party-notices.txt'), 'notices');
    const stdout = execFileSync(process.execPath, ['tools/checkBuildAssets.ts', dir], { encoding: 'utf8' });
    expect(stdout).toContain(`every non-code file in ${dir} came from assets/`);

    writeFileSync(path.join(dir, 'stray.png'), 'not-an-asset');
    const result = spawnSync(process.execPath, ['tools/checkBuildAssets.ts', dir], { encoding: 'utf8' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${dir}/stray.png`);
  });

  // The iPhone and iPad build in dist/touch starts the same way as the desktop one.
  it.each(['renderer', 'touch'])('fails a %s build whose startup it cannot keep to the budget', (name) => {
    const dir = path.join(makeTempBuildDir(), name);
    mkdirSync(dir);
    writeFileSync(path.join(dir, 'index.html'), '<script src="./index.js"></script>');
    writeFileSync(path.join(dir, 'index.js'), 'export {};');
    const result = spawnSync(process.execPath, ['tools/checkBuildAssets.ts', dir], { encoding: 'utf8' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('The build has no AreaScreen chunk to measure.');
  });
});
