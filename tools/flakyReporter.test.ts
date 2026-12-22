import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const run = promisify(execFile);

let scratch: string | undefined;

afterEach(async () => {
  if (scratch !== undefined) await rm(scratch, { recursive: true, force: true });
  scratch = undefined;
});

/** Runs `spec` under the repository's own Playwright settings, as a CI job would. */
async function runInCi(spec: string): Promise<{ output: string; summary: string; results: string[] }> {
  scratch = await mkdtemp(path.join(os.tmpdir(), 'wkc-flaky-'));
  await symlink(path.join(root, 'node_modules'), path.join(scratch, 'node_modules'), 'junction');
  await writeFile(path.join(scratch, 'package.json'), '{"type":"module"}');
  await writeFile(path.join(scratch, 'sample.spec.ts'), `import { expect, test } from '@playwright/test';\n${spec}`);
  const base = JSON.stringify(path.join(root, 'playwright.config.ts'));
  await writeFile(
    path.join(scratch, 'playwright.config.ts'),
    `import base from ${base};
export default { ...base, testDir: '.', projects: [{ name: 'sample' }], webServer: undefined };`,
  );
  const output = path.join(scratch, 'output.txt');
  const summary = path.join(scratch, 'summary.md');
  await writeFile(output, '');
  await writeFile(summary, '');
  await run(process.execPath, [path.join(root, 'node_modules', '@playwright', 'test', 'cli.js'), 'test'], {
    cwd: scratch,
    env: { PATH: process.env['PATH'], CI: '1', GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary },
  });
  return {
    output: await readFile(output, 'utf8'),
    summary: await readFile(summary, 'utf8'),
    results: await readdir(path.join(scratch, 'test-results'), { recursive: true }),
  };
}

describe('the flaky test report', () => {
  it('names a test that passed only on retry, flags the step, and keeps its first trace', async () => {
    const { output, summary, results } = await runInCi(
      `test('sometimes | fails', ({}, info) => { expect(info.retry, 'first try').toBe(1); });`,
    );
    expect(output).toBe('flaky=true\n');
    expect(summary).toContain('### 1 flaky');
    expect(summary).toMatch(/\| sample\.spec\.ts:2 \| sometimes \/ fails \| Error: first try \|/);
    // The attempt that failed, not the retry, is the one worth reading.
    const traces = results.filter((file) => file.endsWith('trace.zip'));
    expect(traces).toHaveLength(1);
    expect(traces[0]).not.toContain('retry');
  }, 60_000);

  it('says nothing when every test passes the first time', async () => {
    const { output, summary } = await runInCi(`test('passes', () => {});`);
    expect([output, summary]).toEqual(['', '']);
  }, 60_000);
});
