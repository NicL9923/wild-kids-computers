import { describe, expect, it } from 'vitest';
import { createSerialQueues } from './serialQueues.ts';

describe('createSerialQueues', () => {
  it('runs tasks on the same key in order and recovers after a rejection', async () => {
    const queues = createSerialQueues();
    const order: string[] = [];
    const first = queues.run('doc', async () => {
      order.push('first');
      throw new Error('boom');
    });
    const second = queues.run('doc', async () => {
      order.push('second');
      return 42;
    });
    await expect(first).rejects.toThrow('boom');
    expect(await second).toBe(42);
    expect(order).toEqual(['first', 'second']);
  });

  it('waits in settled() for follow-up tasks queued by an in-flight task on a matching prefix', async () => {
    const queues = createSerialQueues();
    const gate = Promise.withResolvers<void>();
    let followUpFinished = false;

    void queues.run('profile/kid/settings', async () => {
      await Promise.resolve();
      // Simulates a read finishing with a migration write, or a chained write on the same prefix.
      void queues.run('profile/kid/settings', async () => {
        await gate.promise;
        followUpFinished = true;
      });
    });

    let settledDone = false;
    const settled = (async () => {
      await queues.settled('profile/kid/');
      settledDone = true;
    })();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(followUpFinished).toBe(false);
    expect(settledDone).toBe(false);

    gate.resolve();
    await settled;
    expect(followUpFinished).toBe(true);
    expect(settledDone).toBe(true);
    expect(queues.busy('profile/kid/')).toBe(false);
  });

  it('clears busy() as soon as the settled queue drains', async () => {
    const queues = createSerialQueues();
    await queues.run('app', async () => 'done');
    await queues.settled('app');
    expect(queues.busy('app')).toBe(false);
  });
});
