import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

/**
 * Proves the paint math lint rules fire. It copies the repository's Oxlint config into a
 * temporary project, writes probe files, runs Oxlint there, and reads the JSON report.
 */

const root = process.cwd();
const project = mkdtempSync(path.join(tmpdir(), 'wkc-lint-'));
afterAll(() => rmSync(project, { recursive: true, force: true }));

const config = z
  .record(z.string(), z.unknown())
  .parse(JSON.parse(readFileSync(path.join(root, '.oxlintrc.json'), 'utf8')));
config.jsPlugins = [path.join(root, 'tools/oxlintPlugin.ts')];
config.options = { typeAware: false };
delete config.$schema;
writeFileSync(path.join(project, '.oxlintrc.json'), JSON.stringify(config));

const PROBE = [
  'export const a = Math.sin(1);',
  'export const b = Math.atan2(1, 2);',
  'export const c = Math.pow(2, 3);',
  'export const d = 2 ** 3;',
  'let e = 2;',
  'e **= 2;',
  'export { e };',
  'export const f = Math.sqrt(2) + Math.floor(1.5);',
].join('\n');

const reportSchema = z.object({
  diagnostics: z.array(
    z.object({ code: z.string(), labels: z.array(z.object({ span: z.object({ line: z.number() }) })) }),
  ),
});

function lint(relative: string, text = PROBE): { rule: string; line: number }[] {
  const file = path.join(project, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  const result = spawnSync(path.join(root, 'node_modules/.bin/oxlint'), ['--format', 'json', relative], {
    cwd: project,
    encoding: 'utf8',
  });
  const report = reportSchema.parse(JSON.parse(result.stdout));
  return report.diagnostics
    .map((d) => ({ rule: d.code, line: d.labels[0]?.span.line ?? 0 }))
    .toSorted((x, y) => x.line - y.line);
}

describe('paint math lint rules', () => {
  it('ban inexact Math functions and the ** operator under src/core/paint, and allow sqrt and floor', () => {
    expect(lint('src/core/paint/probe.ts')).toEqual([
      { rule: 'eslint(no-restricted-properties)', line: 1 },
      { rule: 'eslint(no-restricted-properties)', line: 2 },
      { rule: 'eslint(no-restricted-properties)', line: 3 },
      { rule: 'wkc(no-exponent-operator)', line: 4 },
      { rule: 'wkc(no-exponent-operator)', line: 6 },
    ]);
  });

  it('leave code outside the paint engine alone', () => {
    expect(lint('src/core/other/probe.ts')).toEqual([]);
  });
});

const DRAG_PROBE = [
  'export function Probe({ el }: { el: HTMLElement }) {',
  '  el.setPointerCapture(1);',
  '  return (',
  '    <div>',
  '      <img draggable alt="" />',
  '      <img draggable={true} alt="" />',
  '      <img draggable={false} alt="" />',
  '      <div onDragStart={() => undefined} onDragEnd={() => undefined} />',
  '      <div onPointerDown={() => undefined} />',
  '    </div>',
  '  );',
  '}',
].join('\n');

describe('the native drag lint rule', () => {
  it('bans draggable, onDrag handlers, and pointer capture in activities, and allows draggable={false}', () => {
    const rules = lint('src/features/computer-skills/activities/probe/ProbeActivity.tsx', DRAG_PROBE).filter(
      (d) => d.rule === 'wkc(no-native-drag)',
    );
    expect(rules.map((d) => d.line)).toEqual([2, 5, 6, 8, 8]);
  });

  it.each(['src/activityShell/carry/Probe.tsx', 'src/features/paint-studio/Probe.tsx'])(
    'leaves the exempt path %s alone',
    (relative) => {
      expect(lint(relative, DRAG_PROBE).filter((d) => d.rule === 'wkc(no-native-drag)')).toEqual([]);
    },
  );
});

const BOUNDARY_PROBE = [
  "import { readFileSync } from 'node:fs';",
  "import { ipcRenderer } from 'electron';",
  "import type { BrowserWindow } from 'electron/main';",
  "import path from 'path';",
  "export { join } from 'node:path';",
  "export const lazy = () => import('fs/promises');",
  'export const env = process.env;',
  'export const chunk = Buffer.alloc(1);',
  'export const root = globalThis.process;',
  "export const get = () => fetch('./a.txt');",
  "export const get2 = () => window.fetch('./a.txt');",
  "export const socket = () => new WebSocket('ws://x');",
  "export const beacon = () => navigator.sendBeacon('/x');",
  'export { readFileSync, ipcRenderer, path };',
  'export type W = BrowserWindow;',
].join('\n');

const HONEST_PROBE = [
  "import { z } from 'zod';",
  'export const record = { process: 1, fetch: 2, Buffer: 3 };',
  'export const read = (source: { fetch(): void; require: number }) => source.fetch() ?? source.require;',
  'export function local(fetch: () => void, process: number) {',
  '  fetch();',
  '  return process;',
  '}',
  'export { z };',
].join('\n');

/** The lines the boundary rule reports in `relative`. */
function boundary(relative: string, text = BOUNDARY_PROBE): number[] {
  return lint(relative, text)
    .filter((d) => d.rule === 'wkc(renderer-boundary)')
    .map((d) => d.line);
}

describe('the renderer boundary', () => {
  it.each(['src/app/probe.ts', 'src/core/storage/probe.ts', 'src/features/robot-painter/probe.ts'])(
    'bans Node, Electron, and network access in %s',
    (file) => {
      expect(boundary(file)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    },
  );

  it('allows fetch, and only fetch, in a file that reads bundled files', () => {
    const file = 'src/audio/createAppAudio.ts';
    expect(boundary(file)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13]);
  });

  it('leaves names that only look like globals alone', () => {
    expect(boundary('src/app/honest.ts', HONEST_PROBE)).toEqual([]);
  });

  it('leaves tests, which run in Node, and the main process alone', () => {
    for (const file of ['src/app/probe.test.ts', 'src/app/testing/probe.ts', 'electron/main/probe.ts']) {
      expect(boundary(file), file).toEqual([]);
    }
  });
});

const SOUND_AND_TIMER_PROBE = [
  "export const sound = () => new Audio('./a.ogg');",
  'export const later = () => self.setTimeout(() => undefined, 1);',
  'export const frame = () => self.requestAnimationFrame(() => undefined);',
].join('\n');

describe('activity sound and timer rules', () => {
  it('ban a sound element and timers on self under src/features', () => {
    expect(lint('src/features/x/probe.ts', SOUND_AND_TIMER_PROBE).map((d) => d.line)).toEqual([1, 2, 3]);
  });
});
