import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { queued } from './heavyQueue.ts';

// Runs `playwright test` with these arguments, in this machine's shared job queue where it has one. Node starts the
// Playwright script itself, because the `playwright` command is a .cmd file on Windows, which spawn cannot run.
const playwright = fileURLToPath(import.meta.resolve('@playwright/test/cli'));
const [program = process.execPath, ...args] = queued([process.execPath, playwright, 'test', ...process.argv.slice(2)]);
const result = spawnSync(program, args, { stdio: 'inherit' });
if (result.error !== undefined) throw result.error;
process.exitCode = result.status ?? 1;
