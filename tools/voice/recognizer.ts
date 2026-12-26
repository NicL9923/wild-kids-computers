import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { z } from 'zod';
import { MODEL_THREADS } from './kokoro.ts';

/** Runs transcribe.py, the recognizers, and talks to it in JSON lines. */

export interface Recognizer {
  /**
   * One transcript per window. The clips of a window are joined with `gapMs` of silence. With
   * `consonantMs`, a window of two clips is instead that much of the first run into the second.
   */
  transcribe(
    model: 'words' | 'sounds',
    windows: readonly (readonly string[])[],
    gapMs: number,
    consonantMs?: number,
  ): Promise<string[]>;
  close(): void;
}

const VENV = path.join(os.homedir(), '.cache', 'wkc', 'venv-asr');
const PYTHON = path.join(VENV, 'bin', 'python');
const WORKER = path.join(import.meta.dirname, 'transcribe.py');

const INSTALL = `The speech recognizers are not installed. Set them up once on this machine:
  python3 -m venv ${VENV}
  ${VENV}/bin/pip install --index-url https://download.pytorch.org/whl/cpu torch==2.15.0
  ${VENV}/bin/pip install -r tools/voice/asr-requirements.txt`;

/** Throws with the install steps when the recognizer environment is missing or incomplete. */
function requireRecognizer(): void {
  if (!existsSync(PYTHON)) throw new Error(INSTALL);
  try {
    execFileSync(PYTHON, ['-I', '-c', 'import ctranslate2, numpy, torch, transformers'], { stdio: 'pipe' });
  } catch (error) {
    throw new Error(INSTALL, { cause: error });
  }
}

const reply = z.union([z.object({ ready: z.literal(true) }), z.object({ texts: z.array(z.string()) })]);

export function startRecognizer(lang: 'en' | 'es' = 'en'): Recognizer {
  requireRecognizer();
  // HF_HOME keeps the recognizer models with the other caches of this project.
  const child = spawn(PYTHON, ['-I', WORKER, String(MODEL_THREADS), lang], {
    stdio: ['pipe', 'pipe', 'inherit'],
    env: {
      ...process.env,
      HF_HOME: path.join(os.homedir(), '.cache', 'wkc', 'hf'),
      // So the output is the generator's own, not progress bars and library notes.
      HF_HUB_DISABLE_PROGRESS_BARS: '1',
      HF_HUB_VERBOSITY: 'error',
      TRANSFORMERS_VERBOSITY: 'error',
    },
  });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const next = async () => {
    const { value, done } = await lines.next();
    if (done === true) throw new Error('The recognizer stopped. Its error is printed above.');
    return reply.parse(JSON.parse(value));
  };
  const ready = next();
  return {
    async transcribe(model, windows, gapMs, consonantMs) {
      await ready;
      child.stdin.write(`${JSON.stringify({ model, windows, gapMs, consonantMs })}\n`);
      const answer = await next();
      if (!('texts' in answer) || answer.texts.length !== windows.length) {
        throw new Error('The recognizer answered out of turn.');
      }
      return answer.texts;
    },
    close() {
      child.stdin.end();
    },
  };
}
