import { createContext, use, useCallback, useRef, useState, type ReactNode } from 'react';
import { ParentGateDialog } from './ParentGateDialog.tsx';
import type { ParentGateReason, RequestParentGate } from './reasons.ts';

const ParentGateContext = createContext<RequestParentGate | null>(null);

interface OpenGate {
  readonly id: number;
  readonly reason: ParentGateReason;
  /** The element that had focus when the gate opened. Focus goes back to it on cancel. */
  readonly opener: Element | null;
  readonly settle: (passed: boolean) => void;
}

interface GateEntry {
  readonly id: number;
  readonly reason: ParentGateReason;
  readonly opener: Element | null;
  readonly promise: Promise<boolean>;
  readonly resolve: (passed: boolean) => void;
}

/**
 * Hosts the one parent gate of the app. RootLayout mounts it once. Concurrent requests with the
 * same reason share one prompt and answer, so repeated close presses or double clicks ask only
 * once. Requests for a different reason wait in a queue and open their own prompt with its own
 * title once the current gate settles, so approving one action never authorizes another.
 */
export function ParentGateProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<OpenGate | null>(null);
  const activeRef = useRef<GateEntry | null>(null);
  const queueRef = useRef<GateEntry[]>([]);
  const nextId = useRef(0);

  const request = useCallback<RequestParentGate>((reason) => {
    if (activeRef.current?.reason === reason) return activeRef.current.promise;
    const queued = queueRef.current.find((entry) => entry.reason === reason);
    if (queued !== undefined) return queued.promise;

    const { promise, resolve } = Promise.withResolvers<boolean>();
    nextId.current += 1;
    const entry: GateEntry = {
      id: nextId.current,
      reason,
      opener: document.activeElement,
      promise,
      resolve,
    };

    const showEntry = (current: GateEntry, opener: Element | null): void => {
      activeRef.current = current;
      setOpen({
        id: current.id,
        reason: current.reason,
        opener,
        settle: (passed) => {
          if (activeRef.current !== current) return;
          activeRef.current = null;
          current.resolve(passed);
          const next = queueRef.current.shift();
          if (next !== undefined) {
            // A queued request may have been triggered while the previous dialog held focus;
            // prefer an outside element if connected, otherwise fall back to the first gate's opener.
            const nextOpener =
              next.opener !== null && next.opener.isConnected && next.opener.closest('[role="dialog"]') === null
                ? next.opener
                : opener;
            showEntry(next, nextOpener);
          } else {
            setOpen(null);
          }
        },
      });
    };

    if (activeRef.current === null) {
      showEntry(entry, entry.opener);
    } else {
      queueRef.current.push(entry);
    }
    return promise;
  }, []);

  return (
    <ParentGateContext value={request}>
      {children}
      {open !== null && (
        <ParentGateDialog key={open.id} reason={open.reason} opener={open.opener} onSettle={open.settle} />
      )}
    </ParentGateContext>
  );
}

/**
 * The parent gate. Call the function before export, print, quitting under kiosk lock, or
 * anything else a child must not do alone, and act only when it resolves true:
 *
 * ```ts
 * const askParent = useParentGate();
 * if (await askParent('export')) await exportPicture();
 * ```
 */
export function useParentGate(): RequestParentGate {
  const request = use(ParentGateContext);
  if (request === null) throw new Error('useParentGate needs the ParentGateProvider that RootLayout mounts.');
  return request;
}
