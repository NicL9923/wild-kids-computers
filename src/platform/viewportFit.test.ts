// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepViewportFitted } from './viewportFit.ts';

/** A web view of a size in points, showing a page at whatever scale its viewport meta asks for. */
function webView(width: number, height: number) {
  const view = { width, height };
  const listeners = new Set<() => void>();
  const meta = document.createElement('meta');
  meta.name = 'viewport';
  meta.content = 'width=device-width, initial-scale=1.0';
  document.head.append(meta);
  const scale = () => Number(/initial-scale=([\d.]+)/.exec(meta.content)?.[1] ?? 1);
  vi.stubGlobal('visualViewport', {
    get scale() {
      return scale();
    },
    get width() {
      return view.width / scale();
    },
    get height() {
      return view.height / scale();
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  });
  return {
    meta,
    listeners,
    resize(nextWidth: number, nextHeight: number) {
      view.width = nextWidth;
      view.height = nextHeight;
      for (const listener of listeners) listener();
    },
  };
}

const root = document.documentElement;
const floor = () => root.style.getPropertyValue('--wk-target-floor');
const layoutWidth = (meta: HTMLMetaElement) => /width=([\w-]+)/.exec(meta.content)?.[1];

afterEach(() => {
  document.head.replaceChildren();
  document.body.replaceChildren();
  root.removeAttribute('style');
});

describe('keepViewportFitted', () => {
  it('asks for the smallest layout that fits an iPhone, and a target floor of 44 points', () => {
    const { meta } = webView(750, 381);
    keepViewportFitted(window);
    const width = Number(layoutWidth(meta));
    const scale = 750 / width;
    expect(width).toBeGreaterThanOrEqual(1024);
    expect(381 / scale).toBeGreaterThanOrEqual(640);
    expect(meta.content).toContain(`minimum-scale=${String(scale)}, maximum-scale=${String(scale)}, user-scalable=no`);
    expect(Number.parseInt(floor(), 10) * scale).toBeGreaterThanOrEqual(44);
  });

  it('leaves a large iPad at its own size, with zoom locked', () => {
    const { meta } = webView(1366, 1024);
    keepViewportFitted(window);
    expect(meta.content).toBe(
      'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no',
    );
    expect(floor()).toBe('44px');
  });

  it('fits again after a rotation or a split, from the view size rather than the zoomed page', () => {
    const view = webView(1180, 820);
    keepViewportFitted(window);
    expect(layoutWidth(view.meta)).toBe('device-width');
    view.resize(820, 1180);
    expect(layoutWidth(view.meta)).toBe('1024');
    view.resize(590, 820);
    expect(layoutWidth(view.meta)).toBe('1024');
    expect(view.meta.content).toContain(`initial-scale=${String(590 / 1024)}`);
    view.resize(1180, 820);
    expect(layoutWidth(view.meta)).toBe('device-width');
  });

  it('holds still while the keyboard covers part of the view, and fits again once it is gone', () => {
    const view = webView(820, 1180);
    keepViewportFitted(window);
    const before = view.meta.content;
    const field = document.createElement('input');
    document.body.append(field);
    field.focus();
    view.resize(820, 500);
    expect(view.meta.content).toBe(before);
    field.blur();
    view.resize(820, 1180);
    expect(view.meta.content).toBe(before);
  });

  it('stops growing targets on a narrow iPad split, where a larger floor would not fit', () => {
    webView(375, 820);
    keepViewportFitted(window);
    expect(floor()).toBe('96px');
  });

  it('stops when told to', () => {
    const view = webView(820, 1180);
    keepViewportFitted(window)();
    expect(view.listeners.size).toBe(0);
  });
});
