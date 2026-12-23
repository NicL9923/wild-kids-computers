import { BridgeError, type BridgeErrorCode, type OsFamily, type PlatformBridge } from './bridge.ts';
import { BRIDGE_METHODS, type BridgeMethod } from './ipc.ts';
import type { DocumentName } from './names.ts';

/**
 * A short local log an adult can copy into a support request. It never leaves the device by
 * itself. A line holds only the time, the app version, a fixed event name, and values from fixed
 * lists, so a child's name or picture cannot reach it: nothing here copies a message.
 */

/** About a few hundred lines. The oldest go first. */
export const MAX_SUPPORT_LOG_LENGTH = 32 * 1024;

export type SupportEvent =
  | { readonly event: 'started' | 'page-error' | 'page-frozen' }
  | { readonly event: 'page-gone'; readonly reason: string }
  | { readonly event: 'page-load-failed'; readonly netError: number }
  | { readonly event: 'main-failed'; readonly error: unknown }
  | { readonly event: 'bridge-failed'; readonly method: BridgeMethod; readonly error: unknown }
  | { readonly event: 'data-set-aside'; readonly document: DocumentName; readonly newerVersion?: number | undefined };

/** Where the log lives: a file on a computer, browser storage elsewhere. */
export interface SupportLogStore {
  read(): string;
  write(text: string): void;
}

export interface SupportLog {
  record(event: SupportEvent): void;
  details(): string;
}

const PAGE_GONE_REASONS = new Set([
  'clean-exit',
  'abnormal-exit',
  'killed',
  'crashed',
  'oom',
  'launch-failed',
  'integrity-failure',
  'memory-eviction',
]);

const ERROR_NAMES = new Set([
  'Error',
  'TypeError',
  'RangeError',
  'SyntaxError',
  'ReferenceError',
  'AbortError',
  'DataError',
  'InvalidStateError',
  'NotFoundError',
  'QuotaExceededError',
  'TransactionInactiveError',
  'UnknownError',
  'VersionError',
]);

/** `linux 7.3.9`. Only the leading numbers of the version, never a build or host label. */
export function systemLabel(os: OsFamily, version: string): string {
  const numbers = /^\d+(?:[._]\d+)*/.exec(version)?.[0];
  return numbers === undefined ? os : `${os} ${numbers.replaceAll('_', '.')}`;
}

/** The code an error carries, from a bridge or the operating system. Never its message. */
function errorFields(error: unknown): string {
  if (error instanceof BridgeError) return `code=${error.code}`;
  if (typeof error !== 'object' || error === null) return 'kind=other';
  const cause: unknown = Reflect.get(error, 'code');
  if (typeof cause === 'string' && /^E[A-Z0-9]{1,30}$/.test(cause)) return `cause=${cause}`;
  const name: unknown = Reflect.get(error, 'name');
  return `kind=${typeof name === 'string' && ERROR_NAMES.has(name) ? name : 'other'}`;
}

function describe(event: SupportEvent): string {
  switch (event.event) {
    case 'page-gone':
      return `page-gone reason=${PAGE_GONE_REASONS.has(event.reason) ? event.reason : 'other'}`;
    case 'page-load-failed':
      return `page-load-failed net-error=${Math.trunc(event.netError)}`;
    case 'main-failed':
      return `main-failed ${errorFields(event.error)}`;
    case 'bridge-failed':
      return `bridge-failed method=${event.method} ${errorFields(event.error)}`;
    case 'data-set-aside': {
      // The kind of document only. A profile document's name holds the profile's id.
      const kind = event.document.startsWith('profile/') ? event.document.split('/')[2] : event.document;
      const newer = event.newerVersion === undefined ? '' : ` newer-version=${Math.trunc(event.newerVersion)}`;
      return `data-set-aside document=${kind}${newer}`;
    }
    case 'started':
    case 'page-error':
    case 'page-frozen':
      return event.event;
  }
}

export function createSupportLog(options: {
  readonly store: SupportLogStore;
  readonly appVersion: string;
  /** From `systemLabel`. */
  readonly system: string;
  readonly now: () => number;
}): SupportLog {
  const { store, appVersion, system, now } = options;
  return {
    record(event) {
      // A log must never break what it reports on, such as a save on a full disk.
      try {
        const line = `${new Date(now()).toISOString()} ${appVersion} ${describe(event)}\n`;
        let text = `${store.read()}${line}`;
        if (text.length > MAX_SUPPORT_LOG_LENGTH) {
          text = text.slice(text.indexOf('\n', text.length - MAX_SUPPORT_LOG_LENGTH - 1) + 1);
        }
        store.write(text);
      } catch {
        // Nothing to do: there is nowhere else to report it.
      }
    },
    details() {
      let lines = '';
      try {
        lines = store.read();
      } catch {
        // The header still says which app and system this is.
      }
      return `Wild Kids - Computers ${appVersion}, ${system}\n${lines}`;
    },
  };
}

/** A missing file or picture is an ordinary answer, not a failure. */
export function recordBridgeFailure(log: SupportLog, method: BridgeMethod, error: unknown): void {
  const code: BridgeErrorCode = error instanceof BridgeError ? error.code : 'io';
  if (code !== 'not-found') log.record({ event: 'bridge-failed', method, error });
}

/** Records every failed call of a bridge that runs in the page. */
export function recordFailures(bridge: PlatformBridge, log: SupportLog): PlatformBridge {
  for (const method of BRIDGE_METHODS) {
    const [first = '', second] = method.split('.');
    const owner: unknown = second === undefined ? bridge : Reflect.get(bridge, first);
    if (typeof owner !== 'object' || owner === null) continue;
    const key = second ?? first;
    const call: unknown = Reflect.get(owner, key);
    if (typeof call !== 'function') continue;
    // The call starts before the first await, so a file dialog still opens from the tap.
    Reflect.set(owner, key, async (...args: unknown[]) => {
      try {
        const result: unknown = await Reflect.apply(call, owner, args);
        return result;
      } catch (error) {
        recordBridgeFailure(log, method, error);
        throw error;
      }
    });
  }
  return bridge;
}
