import os from 'node:os';
import path from 'node:path';
import { BridgeError, type PrintResult } from '../../src/core/platform/bridge.ts';
import { requireInputPng } from '../../src/core/platform/validation.ts';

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

/** The chosen path, with `.png` added when the adult typed a name without it. */
export function exportTarget(chosenPath: string): string {
  return path.extname(chosenPath).toLowerCase() === '.png' ? chosenPath : `${chosenPath}.png`;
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
