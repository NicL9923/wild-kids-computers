import { describe, expect, it } from 'vitest';
import { createPageRecovery, CRASH_LOOP_MS, FREEZE_GRACE_MS } from './pageRecovery.ts';

/** A clock and timers that move only when the test says so. */
function manualClock() {
  let time = 1_000_000;
  let next = 1;
  const pending = new Map<number, { run: () => void; at: number }>();
  return {
    now: () => time,
    setTimeout: (run: () => void, ms: number) => {
      const id = next++;
      pending.set(id, { run, at: time + ms });
      return id;
    },
    clearTimeout: (id: number) => void pending.delete(id),
    advance(ms: number) {
      time += ms;
      for (const [id, timer] of pending) {
        if (timer.at <= time) {
          pending.delete(id);
          timer.run();
        }
      }
    },
  };
}

/** Lets the answer of a dialog the test just gave reach the code that waits for it. */
const answered = () => new Promise<void>((resolve) => setImmediate(resolve));

function setup() {
  const clock = manualClock();
  const log: string[] = [];
  let closing = false;
  const dialogs: Array<{ answer: (close: boolean) => void; signal: AbortSignal }> = [];
  const dismissals: Array<() => void> = [];
  const recovery = createPageRecovery({
    reload: () => log.push('reload'),
    explainCrash: () => {
      log.push('explain');
      return new Promise<void>((resolve) => dismissals.push(resolve));
    },
    askToClose: (signal) => {
      log.push('ask');
      return new Promise<boolean>((answer) => dialogs.push({ answer, signal }));
    },
    close: () => log.push('close'),
    isClosing: () => closing,
    now: clock.now,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  });
  return {
    clock,
    log,
    dialogs,
    recovery,
    dismissCrash: () => dismissals[0]?.(),
    startClosing: () => {
      closing = true;
    },
  };
}

describe('a page that crashes or fails to load', () => {
  it('loads the app again, after the event that reported it has returned', () => {
    const { clock, log, recovery } = setup();
    recovery.failed();
    expect(log).toEqual([]);
    clock.advance(0);
    expect(log).toEqual(['reload']);
  });

  it('stops reloading after a second failure within a minute, explains, and then closes', async () => {
    const { clock, log, recovery, dismissCrash } = setup();
    recovery.failed();
    clock.advance(CRASH_LOOP_MS - 1);
    recovery.failed();
    recovery.failed();
    clock.advance(CRASH_LOOP_MS);
    expect(log).toEqual(['reload', 'explain']);
    dismissCrash();
    await answered();
    expect(log).toEqual(['reload', 'explain', 'close']);
  });

  it('reloads again when the last failure was more than a minute ago', () => {
    const { clock, log, recovery } = setup();
    recovery.failed();
    clock.advance(CRASH_LOOP_MS);
    recovery.failed();
    clock.advance(0);
    expect(log).toEqual(['reload', 'reload']);
  });

  it('closes at once when the family was already leaving', () => {
    const { clock, log, recovery, startClosing } = setup();
    startClosing();
    recovery.failed();
    clock.advance(0);
    expect(log).toEqual(['close']);
  });
});

describe('a page that stops answering', () => {
  it('waits for it, then asks, and closes when the family chooses to', async () => {
    const { clock, log, recovery, dialogs } = setup();
    recovery.frozen();
    recovery.frozen();
    clock.advance(FREEZE_GRACE_MS - 1);
    expect(log).toEqual([]);
    clock.advance(1);
    recovery.frozen();
    expect(log).toEqual(['ask']);
    dialogs[0]?.answer(true);
    await answered();
    expect(log).toEqual(['ask', 'close']);
  });

  it('asks again later when the family keeps waiting', async () => {
    const { clock, log, recovery, dialogs } = setup();
    recovery.frozen();
    clock.advance(FREEZE_GRACE_MS);
    dialogs[0]?.answer(false);
    await answered();
    clock.advance(FREEZE_GRACE_MS);
    expect(log).toEqual(['ask', 'ask']);
  });

  it('says nothing when the page answers within the grace time', () => {
    const { clock, log, recovery } = setup();
    recovery.frozen();
    clock.advance(FREEZE_GRACE_MS - 1);
    recovery.answering();
    clock.advance(FREEZE_GRACE_MS);
    expect(log).toEqual([]);
  });

  it('takes the question away when the page answers again, and ignores what it returns', async () => {
    const { clock, log, recovery, dialogs } = setup();
    recovery.frozen();
    clock.advance(FREEZE_GRACE_MS);
    recovery.answering();
    expect(dialogs[0]?.signal.aborted).toBe(true);
    dialogs[0]?.answer(true);
    await answered();
    clock.advance(FREEZE_GRACE_MS);
    expect(log).toEqual(['ask']);
  });
});
