import { useEffect } from 'react';
import { useSettings } from '../session/sessionHooks.ts';
import { installOneButtonScanner, SCAN_INTERVAL_MS } from './scanner.ts';
import './oneButton.css';

/**
 * Installs single-switch scanning at the app root only when the active child has one-button play
 * turned on. When off, installs no timers, observers, or listeners.
 */
export function OneButtonScanner() {
  const { settings } = useSettings();
  const { oneButtonPlay, oneButtonSpeed } = settings;

  useEffect(() => {
    if (!oneButtonPlay) return undefined;
    return installOneButtonScanner(document, {
      intervalMs: SCAN_INTERVAL_MS[oneButtonSpeed],
    });
  }, [oneButtonPlay, oneButtonSpeed]);

  return null;
}
