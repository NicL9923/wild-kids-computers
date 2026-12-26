import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

/** The job queue that every project on a Linux development machine shares. Other machines have none. */
const QUEUE = path.join(homedir(), '.agents/tools/linux-heavy-lock.sh');

interface Host {
  readonly platform: NodeJS.Platform;
  readonly ci: boolean;
  readonly queue: string;
}

const thisHost: Host = { platform: process.platform, ci: process.env['CI'] !== undefined, queue: QUEUE };

function hasQueue({ platform, ci, queue }: Host): boolean {
  return platform === 'linux' && !ci && existsSync(queue);
}

/** The command line that runs `command` in a slot of the shared queue, or `command` itself where there is no queue. */
export function queued(command: readonly string[], host: Host = thisHost): readonly string[] {
  return hasQueue(host) ? [host.queue, ...command] : command;
}

/** Throws when `playwright test` starts outside the queue on a machine that has one. Other tools also load the config. */
export function requireQueueSlot(argv: readonly string[], host: Host = thisHost): void {
  if (argv[0] !== 'test' || argv.includes('--list') || !hasQueue(host)) return;
  if (spawnSync(host.queue, ['--check-held'], { stdio: 'ignore' }).status === 0) return;
  throw new Error(
    `Run browser suites through the shared job queue: ${host.queue} npx playwright test ... ` +
      'Add --quick before npx for a run under 60 seconds.',
  );
}
