import type * as FsPromises from 'node:fs/promises';
import { access, mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BridgeError } from '../../src/core/platform/bridge.ts';
import {
  errorCode,
  KeyedQueue,
  NO_PATH_CHECK,
  renameWithRetry,
  writeFileAtomic,
  type PathCheck,
} from './atomicWrite.ts';

const fsFault = vi.hoisted(() => ({
  failWrite: null as Error | null,
  failRm: null as Error | null,
  failRenameCodes: [] as string[],
  renameCalls: 0,
  rmCalls: 0,
}));

vi.mock('node:fs/promises', async (importOriginal) => {
  const real = await importOriginal<typeof FsPromises>();
  return {
    ...real,
    open: async (...args: Parameters<typeof real.open>) => {
      const handle = await real.open(...args);
      if (fsFault.failWrite === null || args[1] !== 'wx') return handle;
      const err = fsFault.failWrite;
      fsFault.failWrite = null;
      return {
        ...handle,
        writeFile: async () => {
          throw err;
        },
        sync: () => handle.sync(),
        close: () => handle.close(),
      };
    },
    rename: async (...args: Parameters<typeof real.rename>) => {
      fsFault.renameCalls += 1;
      const code = fsFault.failRenameCodes.shift();
      if (code !== undefined) {
        throw Object.assign(new Error(`${code}: temporary lock`), { code });
      }
      return real.rename(...args);
    },
    rm: async (...args: Parameters<typeof real.rm>) => {
      fsFault.rmCalls += 1;
      if (fsFault.failRm !== null) {
        const err = fsFault.failRm;
        fsFault.failRm = null;
        throw err;
      }
      return real.rm(...args);
    },
  };
});

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'wkc-atomic-'));
  fsFault.failWrite = null;
  fsFault.failRm = null;
  fsFault.failRenameCodes = [];
  fsFault.renameCalls = 0;
  fsFault.rmCalls = 0;
});

afterEach(async () => {
  fsFault.failWrite = null;
  fsFault.failRm = null;
  fsFault.failRenameCodes = [];
  vi.useRealTimers();
  await rm(dir, { recursive: true, force: true });
});

describe('writeFileAtomic', () => {
  it('creates missing directories and replaces the file', async () => {
    const file = path.join(dir, 'a', 'b', 'doc.json');
    await writeFileAtomic(file, 'one', NO_PATH_CHECK);
    await writeFileAtomic(file, 'two', NO_PATH_CHECK);
    expect(await readFile(file, 'utf8')).toBe('two');
    expect(await readdir(path.dirname(file))).toEqual(['doc.json']);
  });

  it('removes its temporary file when the rename fails, and leaves the target as it was', async () => {
    const target = path.join(dir, 'taken');
    await mkdir(path.join(target, 'child'), { recursive: true });
    await expect(writeFileAtomic(target, 'x', NO_PATH_CHECK)).rejects.toThrow(/EISDIR|EPERM|EEXIST|ENOTEMPTY/);
    expect(await readdir(dir)).toEqual(['taken']);
    expect(await readdir(target)).toEqual(['child']);
  });

  it.each([
    ['before mkdir', 1],
    ['after mkdir and before creating the temporary file', 2],
    ['before the rename', 4],
  ])('stops when the path check refuses %s, and leaves nothing behind', async (_label, refuseAt) => {
    const target = path.join(dir, 'doc.json');
    await writeFileAtomic(target, 'old', NO_PATH_CHECK);
    const checked: string[] = [];
    const check: PathCheck = async (file) => {
      const name = file === target ? 'target' : path.basename(file).endsWith('.tmp') ? 'temporary' : file;
      const exists = await access(file).then(
        () => true,
        () => false,
      );
      checked.push(`${name} ${exists ? 'exists' : 'absent'}`);
      if (checked.length === refuseAt) throw new Error('refused');
    };
    await expect(writeFileAtomic(target, 'new', check)).rejects.toThrow('refused');
    // The temporary file is checked before mkdir, again after mkdir, then both names of the rename.
    expect(checked).toEqual(
      ['temporary absent', 'temporary absent', 'temporary exists', 'target exists'].slice(0, refuseAt),
    );
    expect(await readdir(dir)).toEqual(['doc.json']);
    expect(await readFile(target, 'utf8')).toBe('old');
  });

  it('preserves ENOSPC when removing the temporary file also fails', async () => {
    const target = path.join(dir, 'doc.json');
    const enospc = Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });
    fsFault.failWrite = enospc;
    fsFault.failRm = Object.assign(new Error('EACCES: cleanup denied'), { code: 'EACCES' });
    await expect(writeFileAtomic(target, 'new', NO_PATH_CHECK)).rejects.toBe(enospc);
    expect(fsFault.rmCalls).toBe(1);
  });

  it('skips removing the temporary file when the path check throws forbidden', async () => {
    const target = path.join(dir, 'doc.json');
    const forbidden = new BridgeError('forbidden', 'symlink detected');
    let calls = 0;
    const check: PathCheck = async () => {
      calls += 1;
      if (calls === 3) throw forbidden;
    };
    await expect(writeFileAtomic(target, 'new', check)).rejects.toBe(forbidden);
    expect(fsFault.rmCalls).toBe(0);
    // Temporary file stays untouched because unlinking through a forbidden path is skipped.
    expect((await readdir(dir)).some((name) => name.endsWith('.tmp'))).toBe(true);
  });
});

describe('KeyedQueue', () => {
  it('runs operations on one key in call order, and other keys alongside', async () => {
    const queue = new KeyedQueue();
    const events: string[] = [];
    const gate = Promise.withResolvers<void>();
    const first = queue.run('a', async () => {
      events.push('a1 start');
      await gate.promise;
      events.push('a1 end');
    });
    const second = queue.run('a', async () => void events.push('a2'));
    const other = queue.run('b', async () => void events.push('b1'));
    await other;
    expect(events).toEqual(['a1 start', 'b1']);
    gate.resolve();
    await Promise.all([first, second]);
    expect(events).toEqual(['a1 start', 'b1', 'a1 end', 'a2']);
  });

  it('runs the next operation after one fails, and the caller still sees the failure', async () => {
    const queue = new KeyedQueue();
    const failing = queue.run('a', async () => {
      throw new Error('disk full');
    });
    const next = queue.run('a', async () => 'ran');
    await expect(failing).rejects.toThrow('disk full');
    expect(await next).toBe('ran');
  });

  it('serializes a barrier against child keys without blocking sibling prefixes', async () => {
    const queue = new KeyedQueue();
    const events: string[] = [];
    const activeGate = Promise.withResolvers<void>();
    const barrierGate = Promise.withResolvers<void>();
    const p1 = path.join(dir, 'profile', 'p1');
    const p10 = path.join(dir, 'profile', 'p10');

    const activeDoc = queue.run(path.join(p1, 'settings.json'), async () => {
      events.push('doc-start');
      await activeGate.promise;
      events.push('doc-end');
    });
    const barrier = queue.runBarrier(p1, async () => {
      events.push('barrier-start');
      await barrierGate.promise;
      events.push('barrier-end');
    });
    const queuedPic = queue.run(path.join(p1, 'pictures'), async () => {
      events.push('pic-after');
    });
    const sibling = queue.run(path.join(p10, 'settings.json'), async () => {
      events.push('p10');
    });

    await sibling;
    expect(events).toEqual(['doc-start', 'p10']);

    activeGate.resolve();
    await Promise.resolve();
    barrierGate.resolve();
    await Promise.all([activeDoc, barrier, queuedPic]);
    expect(events).toEqual(['doc-start', 'p10', 'doc-end', 'barrier-start', 'barrier-end', 'pic-after']);
  });

  it('releases child keys even when a barrier rejects', async () => {
    const queue = new KeyedQueue();
    const p1 = path.join(dir, 'profile', 'p1');
    const failing = queue.runBarrier(p1, async () => {
      throw new Error('rm failed');
    });
    const next = queue.run(path.join(p1, 'settings.json'), async () => 'after-barrier');
    await expect(failing).rejects.toThrow('rm failed');
    expect(await next).toBe('after-barrier');
  });

  it('makes a child barrier wait for an active operation on its parent key', async () => {
    const queue = new KeyedQueue();
    const events: string[] = [];
    const parentGate = Promise.withResolvers<void>();
    const parent = path.join(dir, 'profile', 'p1');
    const child = path.join(parent, 'pictures');

    const active = queue.run(parent, async () => {
      events.push('parent-start');
      await parentGate.promise;
      events.push('parent-end');
    });
    const barrier = queue.runBarrier(child, async () => {
      events.push('child-barrier');
    });
    const sibling = queue.run(path.join(dir, 'profile', 'p10'), async () => {
      events.push('sibling');
    });

    await sibling;
    expect(events).toEqual(['parent-start', 'sibling']);
    parentGate.resolve();
    await Promise.all([active, barrier]);
    expect(events).toEqual(['parent-start', 'sibling', 'parent-end', 'child-barrier']);
  });
});

describe('renameWithRetry', () => {
  it('retries transient lock codes, checks both paths each try, and waits with linear backoff', async () => {
    vi.useFakeTimers();
    const from = path.join(dir, 'from.tmp');
    const to = path.join(dir, 'to.json');
    await writeFileAtomic(from, 'payload', NO_PATH_CHECK);
    fsFault.renameCalls = 0;
    fsFault.failRenameCodes = ['EPERM', 'EACCES', 'EBUSY', 'EBUSY'];
    const checked: string[] = [];
    const check: PathCheck = async (file) => {
      checked.push(path.basename(file));
    };

    const pending = renameWithRetry(from, to, check);
    await vi.advanceTimersByTimeAsync(20);
    await vi.advanceTimersByTimeAsync(40);
    await vi.advanceTimersByTimeAsync(60);
    await vi.advanceTimersByTimeAsync(80);
    await pending;

    expect(fsFault.renameCalls).toBe(5);
    expect(checked).toEqual([
      'from.tmp',
      'to.json',
      'from.tmp',
      'to.json',
      'from.tmp',
      'to.json',
      'from.tmp',
      'to.json',
      'from.tmp',
      'to.json',
    ]);
    expect(await readFile(to, 'utf8')).toBe('payload');
  });

  it.each(['EPERM', 'EACCES', 'EBUSY'] as const)('rethrows %s after five failed rename attempts', async (code) => {
    vi.useFakeTimers();
    const from = path.join(dir, 'from.tmp');
    const to = path.join(dir, 'to.json');
    await writeFileAtomic(from, 'payload', NO_PATH_CHECK);
    fsFault.renameCalls = 0;
    fsFault.failRenameCodes = [code, code, code, code, code, code];

    const pending = renameWithRetry(from, to, NO_PATH_CHECK).then(
      () => undefined,
      (error: unknown) => error,
    );
    await vi.runAllTimersAsync();
    expect(await pending).toMatchObject({ code });
    expect(fsFault.renameCalls).toBe(5);
  });

  it('throws immediately on non-retryable rename errors without retrying', async () => {
    const from = path.join(dir, 'from.tmp');
    const to = path.join(dir, 'to.json');
    fsFault.failRenameCodes = ['EXDEV'];
    await expect(renameWithRetry(from, to, NO_PATH_CHECK)).rejects.toMatchObject({ code: 'EXDEV' });
    expect(fsFault.renameCalls).toBe(1);
  });

  it('stops retrying when the path check refuses a retry attempt', async () => {
    vi.useFakeTimers();
    const from = path.join(dir, 'from.tmp');
    const to = path.join(dir, 'to.json');
    fsFault.failRenameCodes = ['EBUSY', 'EBUSY'];
    let checks = 0;
    const check: PathCheck = async () => {
      checks += 1;
      if (checks === 3) throw new BridgeError('forbidden', 'swapped');
    };

    const pending = renameWithRetry(from, to, check).then(
      () => undefined,
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(20);
    expect(await pending).toBeInstanceOf(BridgeError);
    expect(await pending).toMatchObject({ message: 'swapped' });
    expect(fsFault.renameCalls).toBe(1);
  });
});

describe('errorCode', () => {
  it.each([
    ['an Error with a string code', Object.assign(new Error('nope'), { code: 'ENOENT' }), 'ENOENT'],
    ['an Error without a code', new Error('plain'), ''],
    ['an Error with a numeric code', Object.assign(new Error('num'), { code: 42 }), ''],
    ['a plain object with a code', { code: 'ENOENT' }, ''],
    ['null', null, ''],
    ['a string', 'ENOENT', ''],
  ])('returns %s -> %j', (_label, value, expected) => {
    expect(errorCode(value)).toBe(expected);
  });
});
