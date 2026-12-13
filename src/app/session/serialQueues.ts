/**
 * One promise chain per key. A task starts after every earlier task on the same key settles,
 * whether it resolved or rejected, so a failed write never blocks the next one. Tasks on
 * different keys run independently.
 */
export interface SerialQueues {
  /** Runs `task` after the earlier tasks on `key`. The returned promise settles like `task`. */
  run<T>(key: string, task: () => Promise<T>): Promise<T>;
  /** Waits for tasks already queued on exactly this key. Later tasks do not extend the wait. */
  settledKey(key: string): Promise<void>;
  /** Resolves once every task queued so far on keys that start with `prefix` has settled. */
  settled(prefix?: string): Promise<void>;
  /** Whether a task on a key that starts with `prefix` is queued or running. */
  busy(prefix?: string): boolean;
}

export function createSerialQueues(): SerialQueues {
  const tails = new Map<string, Promise<void>>();

  return {
    run(key, task) {
      const previous = tails.get(key) ?? Promise.resolve();
      const result = previous.then(task, task);
      // Forget a key as soon as its tail settles, so busy() clears immediately and the map never grows.
      let tail: Promise<void>;
      const clear = () => {
        if (tails.get(key) === tail) tails.delete(key);
      };
      tail = result.then(clear, clear);
      tails.set(key, tail);
      return result;
    },
    settledKey(key) {
      return tails.get(key) ?? Promise.resolve();
    },
    busy(prefix = '') {
      return [...tails.keys()].some((key) => key.startsWith(prefix));
    },
    async settled(prefix = '') {
      // Loop until quiescent: an in-flight task may queue follow-up work on a matching key (such as
      // a migration write after a read, or cleanup after a profile list write).
      while (true) {
        const pending = [...tails].filter(([key]) => key.startsWith(prefix)).map(([, tail]) => tail);
        if (pending.length === 0) return;
        await Promise.all(pending);
      }
    },
  };
}
