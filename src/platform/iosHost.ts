import { BridgeError, type BridgeErrorCode, type ExportResult, type PrintResult } from '../core/platform/bridge.ts';

/**
 * The page's side of the iPhone and iPad app's one native message handler, `wkHost`
 * (ios/WildKids/HostHandler.swift). The handler is a WKScriptMessageHandlerWithReply that takes
 * the messages below, from the app's own main frame only, and answers each once. Bytes
 * travel as base64, because a script message carries no binary type. The Swift side validates
 * the same shapes again in HostMessage.swift.
 */
export interface IosHost {
  /** Offers PNG files to the share sheet, which saves them to Photos or Files. */
  savePictures(pictures: readonly HostFile[]): Promise<ExportResult>;
  printPicture(png: Uint8Array): Promise<PrintResult>;
  /** Saves one file where the adult chooses in the document picker. */
  saveBackup(name: string, bytes: Uint8Array): Promise<ExportResult>;
  /** The bytes of the file the adult picks, or null when they cancel. */
  openBackup(): Promise<Uint8Array | null>;
  /**
   * Whether an adult turned on "Remove parent PIN" in the Settings app. The switch stays on until
   * finishPinReset, so a reset that did not finish happens again. The desktop's counterpart is
   * deleting app.json.
   */
  pinResetAsked(): Promise<boolean>;
  /** Turns that switch off. Call it only once the PIN is gone from disk. */
  finishPinReset(): Promise<void>;
}

export interface HostFile {
  readonly name: string;
  readonly bytes: Uint8Array;
}

/** Every message the page can send. HostMessage.swift parses exactly these. */
type HostRequest =
  | { type: 'savePictures'; pictures: { name: string; data: string }[] }
  | { type: 'printPicture'; data: string }
  | { type: 'saveBackup'; name: string; data: string }
  | { type: 'openBackup' }
  | { type: 'pinResetAsked' }
  | { type: 'finishPinReset' };

interface MessageHandler {
  postMessage(message: HostRequest): Promise<unknown>;
}

declare global {
  interface Window {
    /** Present in WebKit when a native app registers message handlers. */
    webkit?: { messageHandlers?: { wkHost?: MessageHandler } };
  }
}

const ERROR_CODES: readonly BridgeErrorCode[] = ['invalid-argument', 'too-large', 'storage-full', 'forbidden', 'io'];

/** The handler rejects with "code: detail". Anything else counts as a failed read or write. */
function toBridgeError(error: unknown): BridgeError {
  const message = error instanceof Error ? error.message : String(error);
  const code = ERROR_CODES.find((candidate) => message.startsWith(`${candidate}: `)) ?? 'io';
  return new BridgeError(code, message);
}

const badReply = () => new BridgeError('io', 'The app host answered in a way the page does not understand.');

function field(reply: unknown, key: string): unknown {
  return typeof reply === 'object' && reply !== null ? Reflect.get(reply, key) : undefined;
}

/** The native host, or null outside the iPhone and iPad app. */
export function findIosHost(page: Window): IosHost | null {
  const handler = page.webkit?.messageHandlers?.wkHost;
  if (handler === undefined) return null;

  async function send(message: HostRequest): Promise<unknown> {
    try {
      // A script message handler's postMessage, not the window's: it takes no target origin.
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      return await handler?.postMessage(message);
    } catch (error) {
      throw toBridgeError(error);
    }
  }

  async function outcome<T extends string>(message: HostRequest, done: T): Promise<T | 'cancelled'> {
    const result = field(await send(message), 'result');
    if (result !== done && result !== 'cancelled') throw badReply();
    return result === done ? done : 'cancelled';
  }

  return {
    savePictures: (pictures) =>
      outcome(
        { type: 'savePictures', pictures: pictures.map(({ name, bytes }) => ({ name, data: bytes.toBase64() })) },
        'saved',
      ),
    printPicture: (png) => outcome({ type: 'printPicture', data: png.toBase64() }, 'printed'),
    saveBackup: (name, bytes) => outcome({ type: 'saveBackup', name, data: bytes.toBase64() }, 'saved'),
    async pinResetAsked() {
      const reset = field(await send({ type: 'pinResetAsked' }), 'reset');
      if (typeof reset !== 'boolean') throw badReply();
      return reset;
    },
    async finishPinReset() {
      await send({ type: 'finishPinReset' });
    },
    async openBackup() {
      const data = field(await send({ type: 'openBackup' }), 'data');
      if (data === null) return null;
      if (typeof data !== 'string') throw badReply();
      try {
        return Uint8Array.fromBase64(data);
      } catch {
        throw badReply();
      }
    },
  };
}
