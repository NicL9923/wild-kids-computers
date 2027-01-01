// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../../activityShell/testing/fakeKit.ts';
import { asLookBand } from '../../../core/bands.ts';
import { generateLevel } from '../lessons/move-and-resize/level.ts';
import MoveAndResizeActivity from '../lessons/move-and-resize/MoveAndResizeActivity.tsx';

function mockBox(element: Element, rect: DOMRect): void {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => rect,
  });
}

describe('DesktopWindow keyboard move and resize at reduced scale', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('reaches a move-and-resize difficulty-10 target at scale 0.5 with keyboard arrows alone', () => {
    // 512 x 320 is exactly half of the 1024 x 640 minimum desktop, giving scale = 0.5.
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ): DOMRect {
      if (this.classList.contains('td-viewport') || this.classList.contains('td-desktop')) {
        return new DOMRect(0, 0, 512, 320);
      }
      return new DOMRect(0, 0, 0, 0);
    });

    try {
      const level = generateLevel(7, 10, 'band-9-12');
      expect(level.tolerance).toBe(16);
      const fake = createFakeKit();
      const { container } = render(
        <MoveAndResizeActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />,
      );
      const get = (selector: string) => {
        const found = container.querySelector<HTMLElement>(selector);
        if (found === null) throw new Error(`nothing matches ${selector}`);
        return found;
      };

      const scale = 0.5;
      const stepPx = Math.max(4, Math.round(16 * scale));
      const stepUnits = stepPx / scale;
      expect(stepUnits).toBeLessThanOrEqual(level.tolerance);

      const desktopWindow = get('[data-window]');
      const title = get('.td-title');
      mockBox(title, new DOMRect(level.start.x * scale, level.start.y * scale, level.start.width * scale, 24));

      // Move window into level.place using keyboard carry.
      const movePressesX = Math.round((level.place.x - level.start.x) / stepUnits);
      const movePressesY = Math.round((level.place.y - level.start.y) / stepUnits);
      fireEvent.keyDown(title, { key: 'Enter' });
      expect(title.dataset.carried).toBe('true');
      for (let i = 0; i < Math.abs(movePressesX); i += 1) {
        fireEvent.keyDown(title, { key: movePressesX > 0 ? 'ArrowRight' : 'ArrowLeft' });
      }
      for (let i = 0; i < Math.abs(movePressesY); i += 1) {
        fireEvent.keyDown(title, { key: movePressesY > 0 ? 'ArrowDown' : 'ArrowUp' });
      }
      fireEvent.keyDown(title, { key: 'Enter' });

      const movedX = Number.parseFloat(desktopWindow.style.left) / scale;
      const movedY = Number.parseFloat(desktopWindow.style.top) / scale;
      expect(Math.abs(movedX - level.place.x)).toBeLessThanOrEqual(level.tolerance);
      expect(Math.abs(movedY - level.place.y)).toBeLessThanOrEqual(level.tolerance);
      expect(get('.td-lesson').dataset.lessonStep).toBe('1');

      // Resize window to fit level.outline using keyboard carry.
      const resizeHandle = get('.td-resize');
      mockBox(resizeHandle, new DOMRect(0, 0, 22, 22));
      const resizePressesX = Math.round((level.outline.width - level.place.width) / stepUnits);
      const resizePressesY = Math.round((level.outline.height - level.place.height) / stepUnits);
      fireEvent.keyDown(resizeHandle, { key: 'Enter' });
      expect(resizeHandle.dataset.carried).toBe('true');
      for (let i = 0; i < Math.abs(resizePressesX); i += 1) {
        fireEvent.keyDown(resizeHandle, { key: resizePressesX > 0 ? 'ArrowRight' : 'ArrowLeft' });
      }
      for (let i = 0; i < Math.abs(resizePressesY); i += 1) {
        fireEvent.keyDown(resizeHandle, { key: resizePressesY > 0 ? 'ArrowDown' : 'ArrowUp' });
      }
      fireEvent.keyDown(resizeHandle, { key: 'Enter' });

      const finalWidth = Number.parseFloat(desktopWindow.style.width) / scale;
      const finalHeight = Number.parseFloat(desktopWindow.style.height) / scale;
      expect(Math.abs(finalWidth - level.outline.width)).toBeLessThanOrEqual(level.tolerance);
      expect(Math.abs(finalHeight - level.outline.height)).toBeLessThanOrEqual(level.tolerance);
      expect(get('.td-lesson').dataset.lessonStep).toBe('2');
    } finally {
      spy.mockRestore();
    }
  });
});

describe('DesktopWindow shortcuts without clicking and Mac controls', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('runs Ctrl+Z from outside the toy when focus is on the heading or Replay button, and ignores an outside text input', async () => {
    const { generateLevel: generateUndo } = await import('../lessons/undo-and-redo/level.ts');
    const { default: UndoAndRedoActivity } = await import('../lessons/undo-and-redo/UndoAndRedoActivity.tsx');
    const level = generateUndo(21, 4, 'band-9-12');
    const fake = createFakeKit();
    const { container } = render(
      <div>
        <h1 tabIndex={-1}>Heading</h1>
        <button type='button'>Replay</button>
        <input type='text' aria-label='Outside' />
        <UndoAndRedoActivity level={level} band={asLookBand('band-9-12')} kit={fake.kit} />
      </div>,
    );
    const heading = container.querySelector('h1');
    const replay = container.querySelector('button');
    const outsideInput = container.querySelector('input');
    const note = container.querySelector('textarea');
    if (heading === null || replay === null || outsideInput === null || note === null)
      throw new Error('missing elements');

    // Focusing a text field outside the toy leaves Ctrl+Z to that text field.
    outsideInput.focus();
    fireEvent.keyDown(outsideInput, { key: 'z', ctrlKey: true });
    expect(note.value).toBe(level.sentence?.after);

    // Focusing the Replay button or heading lets the first Ctrl+Z reach the window with no click.
    replay.focus();
    fireEvent.keyDown(replay, { key: 'z', ctrlKey: true });
    expect(note.value).toBe(level.sentence?.before);
    fireEvent.keyDown(heading, { key: 'Z', ctrlKey: true, shiftKey: true });
    expect(note.value).toBe(level.sentence?.after);
  });

  it('places close first on macOS windows', async () => {
    const { ToyDesktop } = await import('./ToyDesktop.tsx');
    const { useDesktop } = await import('./useDesktop.ts');
    const { buildDesktop } = await import('../model/build.ts');
    const { getBridge } = await import('../../../platform/getBridge.ts');
    const { DESKTOP_APP_TRAITS } = await import('../../../core/platform/device.ts');
    const spy = vi.spyOn(getBridge(), 'info').mockResolvedValue({
      ...DESKTOP_APP_TRAITS,
      os: 'mac',
      appVersion: '0.4.0',
      isElectron: false,
    });
    function Harness() {
      const desktop = useDesktop(() => buildDesktop({ windows: [{ app: 'notepad' }] }), asLookBand('band-9-12'));
      return <ToyDesktop desktop={desktop} kit={createFakeKit().kit} band={asLookBand('band-9-12')} />;
    }
    try {
      const { container } = render(<Harness />);
      await vi.waitFor(() => {
        expect(container.querySelector('[data-window]')?.getAttribute('data-os')).toBe('mac');
      });
      const controls = [...container.querySelectorAll('[data-window-control]')].map((element) =>
        element.getAttribute('data-window-control'),
      );
      expect(controls).toEqual(['close', 'minimize', 'maximize']);
    } finally {
      spy.mockRestore();
    }
  });
});
