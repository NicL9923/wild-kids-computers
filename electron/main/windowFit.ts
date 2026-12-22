import { fitZoomFactor } from '../../src/core/platform/layoutFit.ts';

/** The parts of BrowserWindow that fitting the page uses, so a test can supply them. */
export interface FittableWindow {
  on(event: 'resize', listener: () => void): unknown;
  getContentSize(): number[];
  isDestroyed(): boolean;
  readonly webContents: {
    on(event: 'did-finish-load', listener: () => void): unknown;
    setZoomFactor(factor: number): void;
  };
}

/**
 * Keeps the page fitted as the window changes size. `onChange` hears each new factor, so the
 * zoom guard puts back this factor, not 1, when something else changes the zoom.
 */
export function keepPageFitted(window: FittableWindow, onChange: (factor: number) => void): void {
  const fit = () => {
    if (window.isDestroyed()) return;
    const [width = 0, height = 0] = window.getContentSize();
    const factor = fitZoomFactor({ width, height });
    onChange(factor);
    window.webContents.setZoomFactor(factor);
  };
  window.on('resize', fit);
  window.webContents.on('did-finish-load', fit);
  fit();
}
