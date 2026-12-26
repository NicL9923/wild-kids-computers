import { useEffect, useState } from 'react';
import { t } from '../../core/strings/defineStrings.ts';
import { useSettings } from '../session/sessionHooks.ts';
import { installOneButtonScanner, SCAN_INTERVAL_MS } from './scanner.ts';
import { strings } from './strings.ts';
import './oneButton.css';

/**
 * Installs single-switch scanning at the app root only when the active child has one-button play
 * turned on. When off, installs no timers, observers, or listeners. When the child chooses a
 * typing field, shows a button to leave typing and resume scanning.
 */
export function OneButtonScanner() {
  const { settings } = useSettings();
  const { oneButtonPlay, oneButtonSpeed } = settings;
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!oneButtonPlay) return undefined;
    return installOneButtonScanner(document, {
      intervalMs: SCAN_INTERVAL_MS[oneButtonSpeed],
      onEditableFocusChange: setEditing,
    });
  }, [oneButtonPlay, oneButtonSpeed]);

  if (!oneButtonPlay || !editing) return null;

  return (
    <button
      type='button'
      className='wk-button wk-one-button-done-typing'
      data-variant='primary'
      data-scan-escape='true'
      onClick={() => {
        const active = document.activeElement;
        if (active instanceof HTMLElement) active.blur();
      }}
    >
      {t(strings.doneTyping)}
    </button>
  );
}
