import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { queued, requireQueueSlot } from './heavyQueue.ts';

describe('shared job queue', () => {
  let folder: string;
  let queue: string;

  /** A queue that answers `--check-held` with this exit status. */
  function answer(status: number): void {
    writeFileSync(queue, `#!/bin/sh\n[ "$*" = --check-held ] || exit 9\nexit ${String(status)}\n`);
    chmodSync(queue, 0o755);
  }

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'heavy-queue-'));
    queue = path.join(folder, 'queue.sh');
    answer(1);
  });
  afterEach(() => {
    rmSync(folder, { recursive: true });
  });

  it('refuses a suite that holds no slot and names the command to use', () => {
    expect(() => {
      requireQueueSlot(['test'], { platform: 'linux', ci: false, queue });
    }).toThrow(`${queue} npx playwright test`);
  });

  it('lets a suite run inside a slot', () => {
    answer(0);
    expect(() => {
      requireQueueSlot(['test'], { platform: 'linux', ci: false, queue });
    }).not.toThrow();
  });

  it.each([['test', '--list'], ['show-report'], []])('needs no slot when no test runs: %s', (...argv) => {
    expect(() => {
      requireQueueSlot(argv, { platform: 'linux', ci: false, queue });
    }).not.toThrow();
  });

  it('wraps a command only on a machine that has the queue', () => {
    const command = ['playwright', 'test'];
    expect(queued(command, { platform: 'linux', ci: false, queue })).toEqual([queue, ...command]);
    for (const host of [
      { platform: 'linux', ci: true, queue },
      { platform: 'darwin', ci: false, queue },
      { platform: 'linux', ci: false, queue: path.join(folder, 'missing.sh') },
    ] as const) {
      expect(queued(command, host)).toEqual(command);
      expect(() => {
        requireQueueSlot(['test'], host);
      }).not.toThrow();
    }
  });
});
