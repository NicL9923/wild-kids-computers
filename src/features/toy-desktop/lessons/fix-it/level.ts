import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';
import type { DesktopParts } from '../../desktop/parts.ts';
import { buildDesktop, picture, type WindowSpec } from '../../model/build.ts';
import { applyFault, MOSTLY_VISIBLE, type Fault } from '../../model/faults.ts';
import {
  clampDesktopSize,
  clampWindowRect,
  MIN_VISIBLE_TITLE_BAR,
  type Rect,
  type Size,
} from '../../model/geometry.ts';
import { findWindow, type AppKind, type DesktopState } from '../../model/state.ts';
import { LESSON_DESKTOP_SIZE, type LessonLevel } from '../harness/lesson.ts';

/** The problems this lesson poses. A window pushed off to the right is left out: a wide screen shows it. */
type FaultKind =
  | 'sound-muted'
  | 'window-minimized'
  | 'window-behind'
  | 'window-off-side'
  | 'app-frozen'
  | 'battery-low';

const APPS: readonly AppKind[] = ['notepad', 'picture-viewer', 'file-explorer', 'music-box', 'calculator'];

/** The picture the picture viewer shows. */
const VIEWER_PICTURE = 'Fox';

/**
 * Places for windows that never overlap, so the one window hiding behind another is the only
 * hidden one and "the window behind" is never ambiguous.
 */
const FIRST_SLOT: Rect = { x: 24, y: 24, width: 460, height: 290 };

export const SLOTS: readonly Rect[] = [
  FIRST_SLOT,
  { x: 540, y: 24, width: 460, height: 290 },
  { x: 24, y: 334, width: 460, height: 290 },
];

/** Per difficulty: the problems a round may pose, how many at once, and how many windows are open. */
interface FixItRow {
  readonly kinds: readonly FaultKind[];
  readonly faults: number;
  readonly windows: number;
}

const EASIEST: FixItRow = { kinds: ['sound-muted', 'window-minimized'], faults: 1, windows: 2 };

export const DIFFICULTY: readonly FixItRow[] = [
  EASIEST,
  { kinds: ['window-minimized', 'window-behind'], faults: 1, windows: 2 },
  { kinds: ['sound-muted', 'window-minimized', 'window-behind'], faults: 1, windows: 2 },
  { kinds: ['window-behind', 'window-off-side'], faults: 1, windows: 2 },
  {
    kinds: ['sound-muted', 'window-minimized', 'window-behind', 'window-off-side', 'battery-low'],
    faults: 1,
    windows: 3,
  },
  {
    kinds: ['sound-muted', 'window-minimized', 'window-behind', 'window-off-side', 'app-frozen', 'battery-low'],
    faults: 2,
    windows: 3,
  },
  {
    kinds: ['window-minimized', 'window-behind', 'window-off-side', 'app-frozen', 'battery-low'],
    faults: 2,
    windows: 3,
  },
  {
    kinds: ['sound-muted', 'window-minimized', 'window-behind', 'window-off-side', 'app-frozen', 'battery-low'],
    faults: 3,
    windows: 3,
  },
];

export interface FixItLevel extends LessonLevel {
  /** The problems to fix, in the order they are asked for. */
  readonly faults: readonly Fault[];
  /** From difficulty 5, state the problem as the child meets it and keep the direct line as a hint. */
  readonly problemOnly: boolean;
}

/** Turns a kind into a fault on the free windows, taking the windows it uses. */
function faultFor(
  kind: FaultKind,
  free: string[],
  start: DesktopState,
  random: ReturnType<typeof createRandom>,
): Fault {
  if (kind === 'sound-muted') return { kind };
  if (kind === 'battery-low') return { kind };
  const windowId =
    kind === 'window-minimized'
      ? (free.find((id) => findWindow(start, id)?.app.kind === 'notepad') ?? random.pick(free))
      : random.pick(free);
  free.splice(free.indexOf(windowId), 1);
  if (kind === 'window-minimized') return { kind, windowId };
  if (kind === 'window-off-side') return { kind, windowId, side: 'left' };
  if (kind === 'app-frozen') {
    const app = findWindow(start, windowId)?.app.kind;
    if (app === undefined) throw new Error(`fix-it: no window ${windowId}`);
    return { kind, windowId, app };
  }
  const coveredBy = random.pick(free);
  free.splice(free.indexOf(coveredBy), 1);
  return { kind: 'window-behind', windowId, coveredBy };
}

/** How many windows a kind uses. A window behind another uses two. */
const WINDOWS_USED: Readonly<Record<FaultKind, number>> = {
  'sound-muted': 0,
  'battery-low': 0,
  'window-minimized': 1,
  'window-off-side': 1,
  'app-frozen': 1,
  'window-behind': 2,
};

/**
 * Kinds for a round: distinct, and together using no more windows than are open. Drawn again
 * until they fit; with three windows and at most two window problems, most draws do.
 */
function kindsFor(row: FixItRow, random: ReturnType<typeof createRandom>): FaultKind[] {
  for (;;) {
    const kinds = random.sample(row.kinds, row.faults);
    const used = kinds.reduce((sum, kind) => sum + WINDOWS_USED[kind], 0);
    if (used <= row.windows) return kinds;
  }
}

/**
 * A few windows in their own places, and one or more problems. Difficulty brings new problems,
 * a third window, and then two or three problems at once. From difficulty 5 the voice states what
 * looks wrong instead of giving away the fix.
 */
export function generateLevel(seed: number, difficulty: number, _band: Band): FixItLevel {
  const random = createRandom(seed);
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), DIFFICULTY.length);
  const row = DIFFICULTY[clamped - 1] ?? EASIEST;
  const kinds = kindsFor(row, random);
  const needed: AppKind[] = [];
  if (kinds.includes('sound-muted')) needed.push('music-box');
  if (kinds.includes('window-minimized') && clamped >= 5) needed.push('notepad');
  const rest = random.sample(
    APPS.filter((app) => !needed.includes(app)),
    Math.max(0, row.windows - needed.length),
  );
  const apps = random.shuffle([...needed, ...rest]).slice(0, row.windows);
  const windows: WindowSpec[] = apps.map((app, index) => {
    const slot = SLOTS[index] ?? FIRST_SLOT;
    return {
      ...(app === 'picture-viewer' ? { file: VIEWER_PICTURE } : { app }),
      at: { x: slot.x, y: slot.y },
      size: { width: slot.width, height: slot.height },
    };
  });
  const start = buildDesktop({
    size: LESSON_DESKTOP_SIZE,
    files: { [VIEWER_PICTURE]: picture('fox') },
    windows,
  });
  const free = start.windows.map((window) => window.id);
  const faults = kinds.map((kind) => faultFor(kind, free, start, random));
  const desktop = faults.reduce<DesktopState>((state, fault) => applyFault(state, fault), start);
  const frozenApps = faults.flatMap((fault) => (fault.kind === 'app-frozen' ? [fault.app] : []));
  const hasFrozen = frozenApps.length > 0;
  const hasOffSide = faults.some((fault) => fault.kind === 'window-off-side');
  const parts: DesktopParts = {
    icons: frozenApps.map((app) => ({ app })),
    menuBar: false,
    // The sound button and power button show only when that fault is in the round.
    systemSound: faults.some((fault) => fault.kind === 'sound-muted'),
    power: faults.some((fault) => fault.kind === 'battery-low'),
    taskStrip: true,
    launcher: [],
    // Only show Close when an app must be closed and reopened.
    windowControls: hasFrozen ? ['close'] : [],
    move: true,
    resize: false,
    openMaximized: false,
  };
  // Keep a frozen app from sharing the left edge grab zone when both faults appear together.
  if (hasFrozen && hasOffSide) {
    const adjusted = faults.map((fault) =>
      fault.kind === 'window-off-side' ? { ...fault, side: 'right' as const } : fault,
    );
    const rebuilt = adjusted.reduce<DesktopState>((state, fault) => applyFault(state, fault), start);
    const placed = adjusted.reduce<DesktopState>(
      (state, fault) =>
        fault.kind === 'window-off-side'
          ? placeOffSideWindow(state, fault, defaultOffSideMetrics(_band), parts.windowControls?.length ?? 0)
          : state,
      rebuilt,
    );
    return { faults: adjusted, problemOnly: clamped >= 5, parts, desktop: placed };
  }
  const placed = faults.reduce<DesktopState>(
    (state, fault) =>
      fault.kind === 'window-off-side'
        ? placeOffSideWindow(state, fault, defaultOffSideMetrics(_band), parts.windowControls?.length ?? 0)
        : state,
    desktop,
  );
  return { faults, problemOnly: clamped >= 5, parts, desktop: placed };
}

export interface OffSideMetrics {
  /** CSS pixels per desktop unit (from `fitDesktop`). */
  readonly scale: number;
  /** Smallest interactive target size in CSS pixels (`--wk-target-min` / `--td-control`). */
  readonly targetPx: number;
  /** Window border width on one side in CSS pixels (`--wk-border-width`). */
  readonly borderPx: number;
  /** Title bar inline padding on one side in CSS pixels (`--wk-space-unit`). */
  readonly paddingPx: number;
  /** Flex gap between window controls and the title button in CSS pixels (`--wk-space-unit`). */
  readonly gapPx: number;
  /** Which side of the title bar holds `.td-window-controls` (`'left'` on Mac, `'right'` otherwise). */
  readonly controlSide: 'left' | 'right';
}

export interface OffSidePlacement extends OffSideMetrics {
  readonly side: 'left' | 'right';
  readonly desktopWidth: number;
  readonly windowWidth: number;
  /** Number of buttons in `.td-window-controls` on this window. */
  readonly controlCount: number;
}

/** Fallback CSS chrome measurements per band before the DOM is mounted (or in jsdom without CSS). */
export function defaultOffSideMetrics(band: Band, scale = 1, controlSide: 'left' | 'right' = 'right'): OffSideMetrics {
  const targetPx = band === 'band-3-5' ? 72 : band === 'band-6-8' ? 56 : 44;
  return { scale, targetPx, borderPx: 2, paddingPx: 4, gapPx: 4, controlSide };
}

/**
 * Places an off-side window so at least one full `targetPx` of its title button is reachable
 * inside the desktop away from any window buttons, after accounting for scale, border, padding,
 * gap, and control side. Keeps the window strictly below MOSTLY_VISIBLE so the fault starts
 * unsolved.
 */
export function offSideWindowX({
  side,
  desktopWidth,
  windowWidth,
  scale,
  targetPx,
  borderPx,
  paddingPx,
  gapPx,
  controlCount,
  controlSide,
}: OffSidePlacement): number {
  const safeScale = scale > 0 && Number.isFinite(scale) ? scale : 1;
  const controlsBetween =
    controlCount > 0 && ((side === 'right' && controlSide === 'left') || (side === 'left' && controlSide === 'right'));
  const controlsPx = controlsBetween ? controlCount * targetPx + controlCount * gapPx : 0;
  const leadingPx = borderPx + paddingPx + controlsPx;
  const requiredVisiblePx = leadingPx + targetPx;
  // Add 1 CSS px of headroom for subpixel rounding and hit testing at fractional scales.
  const minVisibleUnits = Math.max(MIN_VISIBLE_TITLE_BAR, Math.ceil((requiredVisiblePx + 1) / safeScale));
  const maxVisibleUnits = Math.max(MIN_VISIBLE_TITLE_BAR, Math.ceil(MOSTLY_VISIBLE * windowWidth) - 1);
  const visibleUnits = Math.min(minVisibleUnits, maxVisibleUnits);
  return side === 'left' ? visibleUnits - windowWidth : desktopWidth - visibleUnits;
}

/** Places one off-side window using `offSideWindowX`, preserving minimized state. */
export function placeOffSideWindow(
  state: DesktopState,
  fault: Extract<Fault, { kind: 'window-off-side' }>,
  metrics: OffSideMetrics,
  controlCount: number,
): DesktopState {
  const win = findWindow(state, fault.windowId);
  if (win === undefined) return state;
  const x = offSideWindowX({
    ...metrics,
    side: fault.side,
    desktopWidth: state.size.width,
    windowWidth: win.rect.width,
    controlCount,
  });
  if (win.rect.x === x && !win.maximized) return state;
  return {
    ...state,
    windows: state.windows.map((other) =>
      other.id === fault.windowId ? { ...other, maximized: false, rect: { ...other.rect, x } } : other,
    ),
  };
}

/**
 * Places all off-side windows for a level from the measured desktop size and title-bar chrome
 * metrics, so every off-side window stays off-edge with a full draggable title target.
 */
export function placeOffSideLevel(level: FixItLevel, desktopSize: Size, metrics: OffSideMetrics): FixItLevel {
  const hasOffSide = level.faults.some((fault) => fault.kind === 'window-off-side');
  if (!hasOffSide) return level;
  const size = clampDesktopSize(desktopSize);
  const controlCount = level.parts?.windowControls?.length ?? 0;
  const resized: DesktopState = {
    ...level.desktop,
    size,
    windows: level.desktop.windows.map((window) => ({ ...window, rect: clampWindowRect(window.rect, size) })),
  };
  const desktop = level.faults.reduce<DesktopState>(
    (state, fault) =>
      fault.kind === 'window-off-side' ? placeOffSideWindow(state, fault, metrics, controlCount) : state,
    resized,
  );
  return { ...level, desktop };
}
