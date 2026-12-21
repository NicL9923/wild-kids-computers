import { randomUUID } from 'node:crypto';
import { mkdir, open, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { BridgeError } from '../../src/core/platform/bridge.ts';

/** Windows reports these while an antivirus scanner or indexer briefly holds the target. */
const RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EACCES', 'EBUSY']);
const RENAME_ATTEMPTS = 5;

/**
 * Runs right before a file system call on a path and throws to refuse it. The file store uses it
 * to confirm the path's folder is still the one it checked.
 */
export type PathCheck = (file: string) => Promise<void>;

/** For a path outside the data directory that an adult chose in a save dialog. */
export const NO_PATH_CHECK: PathCheck = async () => {};

/**
 * Writes a temporary file next to the target, flushes it to disk, and renames it over the
 * target. A crash leaves either the old file or the new one, never half of each. `check` runs
 * on the temporary file before it is created and on both names before the rename.
 */
export async function writeFileAtomic(target: string, data: string | Uint8Array, check: PathCheck): Promise<void> {
  const temporary = `${target}.${randomUUID()}.tmp`;
  await check(temporary);
  await mkdir(path.dirname(target), { recursive: true });
  await check(temporary);
  try {
    const handle = await open(temporary, 'wx');
    try {
      await handle.writeFile(data);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await renameWithRetry(temporary, target, check);
  } catch (error) {
    if (!(error instanceof BridgeError && error.code === 'forbidden')) {
      await rm(temporary, { force: true }).catch(() => undefined);
    }
    throw error;
  }
}

/** Renames, retrying the brief locks Windows scanners hold. `check` runs on both names before each try. */
export async function renameWithRetry(from: string, to: string, check: PathCheck): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    await check(from);
    await check(to);
    try {
      await rename(from, to);
      return;
    } catch (error) {
      if (attempt >= RENAME_ATTEMPTS || !RETRYABLE_RENAME_CODES.has(errorCode(error))) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 20));
    }
  }
}

export function errorCode(error: unknown): string {
  return error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : '';
}

function isSameOrChildKey(key: string, prefix: string): boolean {
  return key === prefix || key.startsWith(`${prefix}${path.sep}`);
}

/**
 * Runs operations on the same key one after another, so two writes to one file land in the
 * order they were called. Operations on different keys run concurrently. A barrier on a path
 * prefix waits for every active operation at or below that prefix and holds newer ones until
 * the barrier finishes.
 */
export class KeyedQueue {
  readonly #tails = new Map<string, Promise<unknown>>();
  readonly #barriers = new Map<string, Promise<unknown>>();

  #barriersFor(key: string): Promise<unknown>[] {
    const pending: Promise<unknown>[] = [];
    for (const [prefix, tail] of this.#barriers) {
      if (isSameOrChildKey(key, prefix)) pending.push(tail);
    }
    return pending;
  }

  #chain<T>(key: string, blockers: Promise<unknown>[], operation: () => Promise<T>): Promise<T> {
    const wait = blockers.length === 0 ? Promise.resolve() : Promise.all(blockers);
    const result = wait.then(operation, operation);
    const tail = result.catch(() => undefined);
    this.#tails.set(key, tail);
    void tail.finally(() => {
      if (this.#tails.get(key) === tail) this.#tails.delete(key);
    });
    return result;
  }

  run<T>(key: string, operation: () => Promise<T>): Promise<T> {
    const blockers = this.#barriersFor(key);
    const previous = this.#tails.get(key);
    if (previous !== undefined) blockers.push(previous);
    return this.#chain(key, blockers, operation);
  }

  runBarrier<T>(prefix: string, operation: () => Promise<T>): Promise<T> {
    const blockers: Promise<unknown>[] = [];
    for (const [key, tail] of this.#tails) {
      if (isSameOrChildKey(key, prefix) || isSameOrChildKey(prefix, key)) blockers.push(tail);
    }
    const result = this.#chain(prefix, blockers, operation);
    const tail = this.#tails.get(prefix);
    if (tail !== undefined) {
      this.#barriers.set(prefix, tail);
      void tail.finally(() => {
        if (this.#barriers.get(prefix) === tail) this.#barriers.delete(prefix);
      });
    }
    return result;
  }
}
