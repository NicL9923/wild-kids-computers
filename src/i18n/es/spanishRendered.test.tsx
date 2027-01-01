// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeKit } from '../../activityShell/testing/fakeKit.ts';
import { asContentBand, asLookBand } from '../../core/bands.ts';
import { clearLocaleOverlay, setActiveLocale, setLocaleOverlay } from '../../core/strings/defineStrings.ts';
import { spanishOverlay } from '../../registry/spanishBundle.ts';
import controlsActivity from '../../features/toy-desktop/lessons/controls/activity.ts';
import ControlsActivity from '../../features/toy-desktop/lessons/controls/ControlsActivity.tsx';
import { isMatched } from '../../features/toy-desktop/lessons/controls/level.ts';
import { controlSteps } from '../../features/toy-desktop/lessons/controls/steps.ts';
import oneClickActivity from '../../features/toy-desktop/lessons/one-click-or-two/activity.ts';
import OneClickOrTwoActivity from '../../features/toy-desktop/lessons/one-click-or-two/OneClickOrTwoActivity.tsx';
import { getNode } from '../../features/toy-desktop/model/fileSystem.ts';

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
  setActiveLocale('en');
  clearLocaleOverlay('es');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Spanish rendered cards and step checks', () => {
  it('submits the exact text rendered on the Controls card across every served level and band', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    const seeds = [0, 1, 2, 7, 10, 14, 16];
    let textCardsChecked = 0;

    for (const band of controlsActivity.bands) {
      if (controlsActivity.kind !== 'rounds') throw new Error('controls must be rounds');
      const range = controlsActivity.difficulty[band];
      if (range === undefined) continue;
      for (let d = range.min; d <= range.max; d += 1) {
        for (const seed of seeds) {
          const level = controlsActivity.generateLevel(seed, d, asContentBand(band), asLookBand(band));
          const textTarget = level.targets.find((target) => target.kind === 'text');
          if (textTarget === undefined) continue;
          textCardsChecked += 1;

          const { kit } = createFakeKit();
          const { unmount } = render(<ControlsActivity level={level} band={asLookBand(band)} kit={kit} />);
          const row = document.querySelector('[data-target="text"] .ctl-typed');
          const shownOnCard = row?.textContent?.trim() ?? '';
          expect(shownOnCard.length, `${band} d${d} s${seed} empty card`).toBeGreaterThan(0);
          expect(shownOnCard, `${band} d${d} s${seed} leaked English`).not.toBe(textTarget.value);

          const withTyped = {
            ...level.desktop,
            settings: { ...level.desktop.settings, computerName: shownOnCard },
          };
          expect(isMatched(withTyped, textTarget), `${band} d${d} s${seed} rejected "${shownOnCard}"`).toBe(true);
          expect(
            isMatched(
              { ...level.desktop, settings: { ...level.desktop.settings, computerName: textTarget.value } },
              textTarget,
            ),
            `${band} d${d} s${seed} accepted English "${textTarget.value}"`,
          ).toBe(false);

          const steps = controlSteps(level);
          const stepIndex = level.targets.indexOf(textTarget);
          expect(steps[stepIndex]?.done(withTyped, []), `${band} d${d} s${seed} step rejected "${shownOnCard}"`).toBe(
            true,
          );
          unmount();
        }
      }
    }
    expect(textCardsChecked).toBeGreaterThan(0);
  });

  it('mounts One click or two in Spanish and opens the target picture across served levels and bands', () => {
    setLocaleOverlay('es', spanishOverlay);
    setActiveLocale('es');
    const seeds = [0, 1, 2, 7, 14];

    for (const band of oneClickActivity.bands) {
      if (oneClickActivity.kind !== 'rounds') throw new Error('one-click-or-two must be rounds');
      const range = oneClickActivity.difficulty[band];
      if (range === undefined) continue;
      for (let d = range.min; d <= range.max; d += 1) {
        for (const seed of seeds) {
          const level = oneClickActivity.generateLevel(seed, d, asContentBand(band), asLookBand(band));
          const targetNode = getNode(level.desktop.fs, level.targetId);
          expect(targetNode, `${band} d${d} s${seed} missing target node`).toBeDefined();
          if (targetNode?.kind !== 'picture') continue;

          const { kit } = createFakeKit();
          const { container, unmount } = render(
            <OneClickOrTwoActivity level={level} band={asLookBand(band)} kit={kit} />,
          );
          const button = container.querySelector<HTMLElement>(`[data-item="${targetNode.name}"] .td-item-open`);
          expect(button, `${band} d${d} s${seed} missing item "${targetNode.name}"`).not.toBeNull();
          if (button === null) {
            unmount();
            continue;
          }
          fireEvent.click(button, { detail: 1 });
          expect(
            container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step'),
            `${band} d${d} s${seed} pick "${targetNode.name}"`,
          ).toBe('1');
          fireEvent.click(button, { detail: 2 });
          expect(
            container.querySelector('[data-app="picture-viewer"] [data-picture]')?.getAttribute('data-picture'),
            `${band} d${d} s${seed} opened wrong picture`,
          ).toBe(targetNode.pictureId);
          expect(
            container.querySelector('.td-viewer-caption')?.textContent,
            `${band} d${d} s${seed} wrong caption`,
          ).toBe(targetNode.name);
          expect(
            container.querySelector('[data-lesson-step]')?.getAttribute('data-lesson-step'),
            `${band} d${d} s${seed} open "${targetNode.name}"`,
          ).toBe('2');
          unmount();
        }
      }
    }
  });
});
