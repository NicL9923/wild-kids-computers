import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { SupportLogStore } from '../../src/core/platform/supportLog.ts';
import { errorCode } from './atomicWrite.ts';

/**
 * Keeps the support log in a file in the user data folder. The calls are synchronous, so the line
 * about a crash is written before the process can go away.
 */
export function fileLogStore(file: string): SupportLogStore {
  return {
    read() {
      try {
        return readFileSync(file, 'utf8');
      } catch (error) {
        if (errorCode(error) === 'ENOENT') return '';
        throw error;
      }
    },
    write(text) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, text);
    },
  };
}
