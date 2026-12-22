import { vi } from 'vitest';
import { resetInputKind } from '../inputKind.ts';

/** A touch device: the main pointer is a finger. Call `vi.unstubAllGlobals()` afterwards. */
export function pointerIsCoarse(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)', media: query }));
  resetInputKind();
}
