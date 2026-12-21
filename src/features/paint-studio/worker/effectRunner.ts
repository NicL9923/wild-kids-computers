import type { PaintDocument } from '../../../core/paint/document.ts';
import { cloneSurface, surfaceFromData, type Surface } from '../../../core/paint/surface.ts';
import type { PictureEffect } from '../../../core/paint/types.ts';
import { DeadlineError, withDeadline } from '../../../core/activityKit/deadline.ts';
import type { Scheduler } from '../../../core/activityKit/scheduler.ts';
import { EncodeSnapshotLostError, type EncodedPicture, type EncodeOptions } from '../studio/autosave.ts';
import type { EffectRequest, EffectResponse } from './protocol.ts';

/** Thrown for in-flight or queued requests cancelled because the effect runner was disposed. */
export class DisposedError extends Error {
  override readonly name = 'DisposedError';
  constructor() {
    super('The studio closed.');
  }
}

/** The part of a Worker the runner uses, so tests can pass a fake. */
export interface WorkerLike {
  postMessage(message: EffectRequest, transfer: Transferable[]): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<EffectResponse>) => void): void;
  addEventListener(type: 'error', listener: (event: Event) => void): void;
  terminate(): void;
}

export interface EffectRunner {
  /** Starts the worker and loads the effects, so the first effect the child picks is quick. */
  warm(): Promise<void>;
  /** The effect applied to a copy of the pixels. The source is never changed. */
  run(effect: PictureEffect, source: Surface): Promise<Uint8ClampedArray>;
  /**
   * The gallery files for a picture. The pixels are copied before it returns, so the child can
   * paint on while the worker encodes.
   */
  encode(doc: PaintDocument, pageId: string | null, options?: EncodeOptions): Promise<EncodedPicture>;
  dispose(): void;
}

/**
 * How long each request to the worker may take, in milliseconds, before the runner gives up on
 * that worker. `npm run perf` measures the round trips on a 1600 by 1000 picture. On an Intel
 * i9-14900HX, starting the worker took 15 ms, the slowest effect (outlineSketch) 252 ms, and
 * encoding a picture of pure noise, the hardest case for PNG, at most 578 ms. Each deadline is at
 * least 15 times its slowest measured round trip, room for a slow school laptop that is busy.
 */
export interface WorkerDeadlines {
  /** Starting the worker and loading the effects. The studio waits for it before it is ready. */
  readonly warm: number;
  /** One whole-picture effect. Painting waits for it. */
  readonly apply: number;
  /** The gallery files. Leaving the studio waits for them. */
  readonly encode: number;
  /** The gallery files on this thread, after the worker failed. The last try before the save fails. */
  readonly encodeHere: number;
}

export const WORKER_DEADLINES: WorkerDeadlines = Object.freeze({
  warm: 10_000,
  apply: 5_000,
  encode: 10_000,
  encodeHere: 10_000,
});

/**
 * After this many workers in a row miss a deadline, effects and encoding stay on this thread. A
 * worker that answered anything since then resets the count.
 */
const MAX_STALLED_WORKERS = 3;

interface QueuedRequest {
  request: EffectRequest;
  transfer: Transferable[];
  deadlineMs: number;
  resolve: (response: EffectResponse) => void;
  reject: (error: Error) => void;
}

interface InFlightRequest {
  id: number;
  cancel: () => void;
  resolve: (response: EffectResponse) => void;
  reject: (error: Error) => void;
}

/** Applies the effect on this thread. The fallback when a worker cannot start. */
function applyHere(effect: PictureEffect, source: Surface): Uint8ClampedArray {
  const target = cloneSurface(source);
  effect.apply(cloneSurface(source), target);
  return target.data;
}

/**
 * Runs whole-picture effects in a worker. If the worker fails to start, dies, or does not answer
 * in time, the runner does the work on this thread instead, so a child's choice always does
 * something and a save always ends. A worker that missed a deadline is stopped, and the next
 * request starts a fresh one; one that crashed is not started again.
 *
 * `timers` must run in real time, such as `systemScheduler()`: the worker does.
 */
export function createEffectRunner(
  makeWorker: () => WorkerLike | null,
  encodeHere: (doc: PaintDocument, pageId: string | null) => Promise<EncodedPicture>,
  timers: Pick<Scheduler, 'setTimeout'>,
  deadlines: WorkerDeadlines = WORKER_DEADLINES,
): EffectRunner {
  let worker: WorkerLike | null = null;
  let broken = false;
  let stalled = 0;
  let nextId = 1;
  let inFlight: InFlightRequest | null = null;
  const queue: QueuedRequest[] = [];

  /** Stops the worker, fails the active request, and either fails the queue or retries it on a fresh worker. */
  function stop(error: Error): void {
    const stopping = worker;
    worker = null;
    const current = inFlight;
    inFlight = null;
    if (current !== null) {
      current.cancel();
      current.reject(error);
    }
    if (broken) {
      for (const entry of queue.splice(0)) entry.reject(error);
    }
    stopping?.terminate();
    if (!broken) pump();
  }

  function ensureWorker(): WorkerLike | null {
    if (broken) return null;
    if (worker !== null) return worker;
    let started: WorkerLike | null;
    try {
      started = makeWorker();
    } catch {
      started = null;
    }
    if (started === null) {
      broken = true;
      return null;
    }
    const current = started;
    worker = current;
    // A worker that was stopped can still have a message or an error on its way. Only the
    // current worker is heard, so a late answer never lands and a late error never stops the
    // fresh worker.
    current.addEventListener('message', (event: MessageEvent<EffectResponse>) => {
      if (worker !== current) return;
      stalled = 0;
      if (inFlight === null || inFlight.id !== event.data.id) return;
      const entry = inFlight;
      inFlight = null;
      entry.cancel();
      entry.resolve(event.data);
      pump();
    });
    current.addEventListener('error', () => {
      if (worker !== current) return;
      broken = true;
      stop(new Error('The effect worker stopped.'));
    });
    return current;
  }

  /** Dispatches the next queued request and starts its deadline when it actually begins running. */
  function pump(): void {
    if (inFlight !== null || queue.length === 0) return;
    const next = queue.shift();
    if (next === undefined) return;
    const target = ensureWorker();
    if (target === null) {
      const error = new Error('No effect worker.');
      next.reject(error);
      for (const entry of queue.splice(0)) entry.reject(error);
      return;
    }
    const cancel = timers.setTimeout(() => {
      stalled += 1;
      if (stalled >= MAX_STALLED_WORKERS) broken = true;
      stop(new DeadlineError(`The effect worker's ${next.request.kind}`, next.deadlineMs));
    }, next.deadlineMs);
    inFlight = { id: next.request.id, cancel, resolve: next.resolve, reject: next.reject };
    try {
      target.postMessage(next.request, next.transfer);
    } catch (error) {
      inFlight = null;
      cancel();
      next.reject(error instanceof Error ? error : new Error(String(error)));
      pump();
    }
  }

  function send(request: EffectRequest, transfer: Transferable[], deadlineMs: number): Promise<EffectResponse> {
    if (broken) return Promise.reject(new Error('No effect worker.'));
    return new Promise((resolve, reject) => {
      const entry: QueuedRequest = { request, transfer, deadlineMs, resolve, reject };
      // Interactive effects run ahead of queued background encodes so saves cannot stall them.
      if (request.kind === 'apply') {
        const firstEncode = queue.findIndex((item) => item.request.kind === 'encode');
        if (firstEncode === -1) queue.push(entry);
        else queue.splice(firstEncode, 0, entry);
      } else {
        queue.push(entry);
      }
      pump();
    });
  }

  return {
    async warm() {
      await send({ kind: 'warm', id: nextId++ }, [], deadlines.warm).catch(() => undefined);
    },
    async run(effect, source) {
      const pixels = source.data.slice();
      try {
        const response = await send(
          { kind: 'apply', id: nextId++, effectId: effect.id, width: source.width, height: source.height, pixels },
          [pixels.buffer],
          deadlines.apply,
        );
        if (response.kind === 'result') return response.pixels;
      } catch (error) {
        if (error instanceof DisposedError) throw error;
        // Fall through to this thread.
      }
      return applyHere(effect, source);
    },
    async encode(doc, pageId, options) {
      const { width, height } = doc;
      const paint = doc.paint.data.slice();
      const mask = doc.mask === null ? null : doc.mask.data.slice();
      if (options?.onThisThread !== true) {
        try {
          const request = { kind: 'encode', id: nextId++, width, height, paint, mask, pageId } as const;
          const response = await send(
            request,
            mask === null ? [paint.buffer] : [paint.buffer, mask.buffer],
            deadlines.encode,
          );
          if (response.kind === 'encoded') return { png: response.png, thumbnail: response.thumbnail };
        } catch (error) {
          if (error instanceof DisposedError) throw error;
          // Fall through to this thread.
        }
      }
      // A copy the worker never received is still intact. One it did receive was detached on
      // transfer, so never encode the live mutated document with a possibly stale page id.
      if (paint.byteLength === 0 || (mask !== null && mask.byteLength === 0)) {
        throw new EncodeSnapshotLostError();
      }
      const here = {
        width,
        height,
        paint: surfaceFromData(width, height, paint),
        mask: mask === null ? null : surfaceFromData(width, height, mask),
      };
      // If this thread cannot encode either, the save fails the usual way: the picture stays.
      return withDeadline(
        encodeHere(here, pageId),
        deadlines.encodeHere,
        timers,
        'Encoding the picture on this thread',
      );
    },
    dispose() {
      broken = true;
      stop(new DisposedError());
    },
  };
}

/** The real worker. Vite bundles it as a module worker. */
export function startEffectWorker(): WorkerLike | null {
  if (typeof Worker === 'undefined') return null;
  return new Worker(new URL('./pictureEffect.worker.ts', import.meta.url), { type: 'module', name: 'picture-effects' });
}
