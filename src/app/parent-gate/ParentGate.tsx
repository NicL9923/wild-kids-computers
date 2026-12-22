import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createGateAttempts } from './challenge.ts';
import { ParentGateDialog } from './ParentGateDialog.tsx';
import type { ParentGateReason, RequestParentGate } from './reasons.ts';

type AskGate = (reason: ParentGateReason, withdrawn: AbortSignal) => Promise<boolean>;

const ParentGateContext = createContext<AskGate | null>(null);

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
  /** How many askers still want the answer. */
  askers: number;
}

/**
 * Hosts the one parent gate of the app. RootLayout mounts it once. Concurrent requests with the
 * same reason share one prompt and answer, so repeated close presses or double clicks ask only
 * once. Requests for a different reason wait in a queue and open their own prompt with its own
 * title once the current gate settles, so approving one action never authorizes another. A gate
 * nobody waits for any more is withdrawn. The wait after a wrong answer outlasts the dialog.
 */
export function ParentGateProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<OpenGate | null>(null);
  const activeRef = useRef<GateEntry | null>(null);
  const queueRef = useRef<GateEntry[]>([]);
  const nextId = useRef(0);
  const [attempts] = useState(createGateAttempts);

  const request = useCallback<AskGate>((reason, withdrawn) => {
    if (withdrawn.aborted) return Promise.resolve(false);

    const showEntry = (current: GateEntry, opener: Element | null): void => {
      activeRef.current = current;
      setOpen({
        id: current.id,
        reason: current.reason,
        opener,
        settle: (passed) => finish(current, opener, passed),
      });
    };

    const finish = (current: GateEntry, opener: Element | null, passed: boolean): void => {
      if (activeRef.current !== current) return;
      activeRef.current = null;
      current.resolve(passed);
      const next = queueRef.current.shift();
      if (next === undefined) {
        setOpen(null);
        return;
      }
      // A queued request may have been triggered while the previous dialog held focus; prefer
      // an outside element if connected, otherwise fall back to the first gate's opener.
      const nextOpener =
        next.opener !== null && next.opener.isConnected && next.opener.closest('[role="dialog"]') === null
          ? next.opener
          : opener;
      showEntry(next, nextOpener);
    };

    let entry =
      activeRef.current?.reason === reason
        ? activeRef.current
        : queueRef.current.find((queued) => queued.reason === reason);
    if (entry === undefined) {
      const { promise, resolve } = Promise.withResolvers<boolean>();
      nextId.current += 1;
      entry = { id: nextId.current, reason, opener: document.activeElement, promise, resolve, askers: 0 };
      if (activeRef.current === null) showEntry(entry, entry.opener);
      else queueRef.current.push(entry);
    }

    const wanted = entry;
    wanted.askers += 1;
    const gone = Promise.withResolvers<boolean>();
    const withdraw = () => {
      gone.resolve(false);
      wanted.askers -= 1;
      if (wanted.askers > 0) return;
      if (activeRef.current === wanted) finish(wanted, wanted.opener, false);
      else queueRef.current = queueRef.current.filter((queued) => queued !== wanted);
    };
    withdrawn.addEventListener('abort', withdraw, { once: true });
    return Promise.race([wanted.promise, gone.promise]).finally(() => withdrawn.removeEventListener('abort', withdraw));
  }, []);

  return (
    <ParentGateContext value={request}>
      {children}
      {open !== null && (
        <ParentGateDialog
          key={open.id}
          reason={open.reason}
          opener={open.opener}
          attempts={attempts}
          onSettle={open.settle}
        />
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
 *
 * When the component that asked goes away, such as by the back button, its request is withdrawn
 * and resolves false, so no gate is left floating over another screen.
 */
export function useParentGate(): RequestParentGate {
  const request = use(ParentGateContext);
  if (request === null) throw new Error('useParentGate needs the ParentGateProvider that RootLayout mounts.');
  const asker = useRef<AbortController | null>(null);
  // Declared before any effect of the caller that asks, so the controller is there for it.
  useEffect(() => {
    const controller = new AbortController();
    asker.current = controller;
    return () => controller.abort();
  }, []);
  return useCallback(
    (reason) => {
      const controller = asker.current;
      return controller === null ? Promise.resolve(false) : request(reason, controller.signal);
    },
    [request],
  );
}
