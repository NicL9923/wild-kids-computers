/**
 * The layout of the keyboard the child is typing on: the browser's report where it has one, and
 * what each real press shows. Kept for the whole run of the app, so one activity's presses teach
 * the next.
 */

import { useSyncExternalStore } from 'react';
import { buildLayout, canLearn, type BoardLayout, type SeenPress } from './layouts.ts';

interface LayoutReport {
  getLayoutMap(): Promise<Iterable<readonly [string, string]>>;
}

let map: ReadonlyMap<string, string> | null = null;
let asked = false;
let learned: readonly SeenPress[] = [];
/** The layouts built from what is known now, one for Macs and one for other computers. */
const built = new Map<boolean, BoardLayout>();
const listeners = new Set<() => void>();

function changed(): void {
  built.clear();
  for (const listener of listeners) listener();
}

/** Chromium can report the layout. Safari and iPadOS cannot, and learn from the presses. */
async function askForReport(): Promise<void> {
  if (asked) return;
  asked = true;
  // The keyboard report is not in TypeScript's DOM types, so its shape is named here.
  const report = (navigator as Navigator & { readonly keyboard?: LayoutReport }).keyboard;
  if (typeof report?.getLayoutMap !== 'function') return;
  try {
    map = new Map(await report.getLayoutMap());
    changed();
  } catch {
    // Refused, such as in a frame. The presses teach the layout instead.
  }
}

/** Remembers what a real press typed. */
export function learnPress(press: SeenPress & { readonly ctrlKey: boolean; readonly metaKey: boolean }): void {
  // A shortcut can report another character than the key types.
  if (press.metaKey || (press.ctrlKey && !press.altKey) || !canLearn(press)) return;
  const same = (other: SeenPress) =>
    other.code === press.code && other.shiftKey === press.shiftKey && other.altKey === press.altKey;
  if (learned.some((other) => same(other) && other.key === press.key)) return;
  const { key, code, shiftKey, altKey } = press;
  learned = [...learned.filter((other) => !same(other)), { key, code, shiftKey, altKey }];
  changed();
}

if (typeof window !== 'undefined') {
  // The app lives as long as this listener, so it is never removed.
  window.addEventListener('keydown', learnPress, { capture: true });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void askForReport();
  return () => listeners.delete(listener);
}

/** The layout right now, for a key handler that runs before the screen draws again. */
export function readBoardLayout(mac: boolean): BoardLayout {
  let layout = built.get(mac);
  if (layout === undefined) {
    layout = buildLayout({ map, mac, learned });
    built.set(mac, layout);
  }
  return layout;
}

export function useBoardLayout(mac: boolean): BoardLayout {
  return useSyncExternalStore(subscribe, () => readBoardLayout(mac));
}

/** Starts over, for tests. */
export function resetBoardLayout(): void {
  map = null;
  asked = false;
  learned = [];
  changed();
}
