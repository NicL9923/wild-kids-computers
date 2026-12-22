import { lstat, open, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { BridgeError, type PrintResult } from '../../src/core/platform/bridge.ts';
import { numberedFileName } from '../../src/core/platform/names.ts';
import { requireInputPng } from '../../src/core/platform/validation.ts';
import { errorCode } from './atomicWrite.ts';

/**
 * Picks a sensible default folder for the save dialog. Minimal Linux installs without
 * xdg-user-dirs throw on `app.getPath('pictures')`, so fall back to documents, home, or os.homedir.
 */
export function resolvePicturesDir(getPath: (name: 'pictures' | 'documents' | 'home') => string): string {
  for (const name of ['pictures', 'documents', 'home'] as const) {
    try {
      const value = getPath(name);
      if (value !== '') return value;
    } catch {
      // Try the next fallback.
    }
  }
  return os.homedir();
}

export function checkOutputPng(png: Uint8Array): void {
  requireInputPng(png, 'picture');
}

/** The chosen path, with the extension added when the adult typed a name without it. */
export function exportTarget(chosenPath: string, extension: 'png' | 'zip' = 'png'): string {
  return path.extname(chosenPath).toLowerCase() === `.${extension}` ? chosenPath : `${chosenPath}.${extension}`;
}

async function isLink(file: string): Promise<boolean> {
  try {
    return (await lstat(file)).isSymbolicLink();
  } catch (error) {
    if (errorCode(error) === 'ENOENT') return false;
    throw error;
  }
}

/**
 * Writes a file into a folder the adult chose without touching anything there: a taken name, a
 * link included, gets a number instead. Returns the path written.
 */
export async function writeNewFile(folder: string, stem: string, data: Uint8Array): Promise<string> {
  for (let attempt = 1; ; attempt += 1) {
    const file = path.join(folder, numberedFileName(stem, attempt, 'png'));
    let handle;
    try {
      // `wx` fails on any existing name, so nothing is ever replaced. Windows writes through a link
      // whose target is gone, so a name that is a link counts as taken before the open.
      if (await isLink(file)) continue;
      handle = await open(file, 'wx');
    } catch (error) {
      if (errorCode(error) === 'EEXIST') continue;
      throw error;
    }
    try {
      await handle.writeFile(data);
      await handle.close();
    } catch (error) {
      await handle.close().catch(() => undefined);
      await rm(file, { force: true });
      throw error;
    }
    return file;
  }
}

/**
 * What a finished print job means for the bridge. Electron 45 reports the adult cancelling the
 * print dialog as the failure reason "Print job canceled", which is a choice, not a failure.
 */
export function printOutcome(success: boolean, failureReason: string): PrintResult | BridgeError {
  if (success) return 'printed';
  if (/\bcancel(?:l)?ed\b/i.test(failureReason)) return 'cancelled';
  return new BridgeError('io', `Printing failed: ${failureReason}`);
}
