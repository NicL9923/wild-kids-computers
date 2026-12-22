import { describe, expect, it } from 'vitest';
import { BridgeError } from './bridge.ts';
import {
  createSupportLog,
  MAX_SUPPORT_LOG_LENGTH,
  recordBridgeFailure,
  systemLabel,
  type SupportEvent,
} from './supportLog.ts';

const NAME = 'Zelda';

function memoryLog(initial = '') {
  let text = initial;
  let time = Date.parse('2026-12-22T10:00:00.000Z');
  const log = createSupportLog({
    store: {
      read: () => text,
      write: (next) => {
        text = next;
      },
    },
    appVersion: '0.4.0',
    system: 'linux 7.3.9',
    now: () => (time += 1000),
  });
  return { log, text: () => text };
}

const fullDisk = (): never => {
  throw new Error('disk full');
};

const coded = (code: string) => Object.assign(new Error(`${code}: open '/home/${NAME}/x'`), { code });

describe('createSupportLog', () => {
  it('heads the text with the app and system, then one line for each event', () => {
    const { log } = memoryLog();
    log.record({ event: 'started' });
    log.record({ event: 'bridge-failed', method: 'pictures.save', error: coded('EACCES') });
    expect(log.details()).toBe(
      'Wild Kids - Computers 0.4.0, linux 7.3.9\n' +
        '2026-12-22T10:00:01.000Z 0.4.0 started\n' +
        '2026-12-22T10:00:02.000Z 0.4.0 bridge-failed method=pictures.save cause=EACCES\n',
    );
  });

  it.each<[SupportEvent, string]>([
    [{ event: 'page-gone', reason: 'oom' }, 'page-gone reason=oom'],
    [{ event: 'page-gone', reason: NAME }, 'page-gone reason=other'],
    [{ event: 'page-load-failed', netError: -6 }, 'page-load-failed net-error=-6'],
    [{ event: 'main-failed', error: new TypeError(`${NAME} is not a function`) }, 'main-failed kind=TypeError'],
    [{ event: 'main-failed', error: Object.assign(new Error(NAME), { name: NAME }) }, 'main-failed kind=other'],
    [{ event: 'main-failed', error: coded(`E ${NAME}`) }, 'main-failed kind=Error'],
    [{ event: 'main-failed', error: NAME }, 'main-failed kind=other'],
    [
      { event: 'bridge-failed', method: 'documents.write', error: new BridgeError('too-large', `${NAME} is large`) },
      'bridge-failed method=documents.write code=too-large',
    ],
    [{ event: 'data-set-aside', document: 'profiles' }, 'data-set-aside document=profiles'],
    [
      { event: 'data-set-aside', document: 'profile/p1/activity/color-match', newerVersion: 3 },
      'data-set-aside document=activity newer-version=3',
    ],
  ])('writes %o as fixed words only', (event, line) => {
    const { log, text } = memoryLog();
    log.record(event);
    expect(text()).toBe(`2026-12-22T10:00:01.000Z 0.4.0 ${line}\n`);
    expect(text()).not.toContain(NAME);
    expect(text()).not.toContain('p1');
  });

  it('drops the oldest whole lines to stay under the cap', () => {
    const { log, text } = memoryLog();
    log.record({ event: 'page-frozen' });
    for (let index = 0; index < 1000; index += 1) log.record({ event: 'started' });
    log.record({ event: 'page-error' });
    expect(text().length).toBeLessThanOrEqual(MAX_SUPPORT_LOG_LENGTH);
    expect(text().length).toBeGreaterThan(MAX_SUPPORT_LOG_LENGTH - 100);
    expect(text()).not.toContain('page-frozen');
    expect(text().startsWith('2026-12-22T')).toBe(true);
    expect(text().endsWith('page-error\n')).toBe(true);
  });

  it('skips a missing file or picture, which is an ordinary answer', () => {
    const { log, text } = memoryLog();
    recordBridgeFailure(log, 'pictures.read', new BridgeError('not-found', 'No picture.'));
    expect(text()).toBe('');
    recordBridgeFailure(log, 'pictures.read', new Error('Something else.'));
    expect(text()).toContain('method=pictures.read kind=Error');
  });

  it('never fails its caller when the log cannot be read or written', () => {
    const log = createSupportLog({
      store: { read: fullDisk, write: fullDisk },
      appVersion: '0.4.0',
      system: 'mac',
      now: () => 0,
    });
    log.record({ event: 'started' });
    expect(log.details()).toBe('Wild Kids - Computers 0.4.0, mac\n');
  });
});

describe('systemLabel', () => {
  it.each([
    ['7.3.9-300.fc45.x86_64', 'linux 7.3.9'],
    ['18_5', 'linux 18.5'],
    ['', 'linux'],
    [`${NAME}-kernel`, 'linux'],
  ])('keeps only the numbers of %j', (version, label) => {
    expect(systemLabel('linux', version)).toBe(label);
  });
});
