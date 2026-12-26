import { spawnSync } from 'node:child_process';
import { queued } from './heavyQueue.ts';

// Runs a command through this machine's shared job queue, where it has one: `node tools/queued.ts playwright test`.
const [program, ...args] = queued(process.argv.slice(2));
if (program === undefined) throw new Error('usage: node tools/queued.ts COMMAND [ARGS...]');
const result = spawnSync(program, args, { stdio: 'inherit' });
if (result.error !== undefined) throw result.error;
process.exitCode = result.status ?? 1;
