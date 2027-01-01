import type { StoryLevel, StorySetting, StoryType } from './level.ts';

/**
 * Pure geometry and grouping model for the illustrated story-problem scene.
 *
 * Every coordinate is in the 1000 x 420 scene viewBox so the SVG backdrop, props, and story
 * objects stay locked together at every window and phone size with zero cropping or overlap.
 *
 * Rules enforced here:
 * - Small numbers (up to 10) draw every single object one by one, large and countable.
 * - Larger numbers (11 to 20, ages 6 to 12 only) draw full ten-groups (2 x 5 frames labeled 10)
 *   plus loose ones, or two aligned 2 x 5 ten-frames in compare mode. Never one thing for 12.
 * - Unknown starts and large missing addends keep the answer hidden behind a setting prop until
 *   the child answers.
 */

export const SCENE_WIDTH = 1000;
export const SCENE_HEIGHT = 420;

const TEN_BUNDLE_W = 180;
const TEN_BUNDLE_H = 86;

type SceneItemRole = 'present' | 'arriving' | 'ghost' | 'departed' | 'revealed' | 'compare-top' | 'compare-bottom';

export interface SceneItem {
  readonly id: string;
  readonly role: SceneItemRole;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly value: 1 | 10;
  readonly width: number;
  readonly height: number;
  readonly index: number;
  readonly extra?: boolean;
  /** Offset in viewBox units where the short one-shot motion begins. */
  readonly fromDx?: number;
  readonly fromDy?: number;
  /** Stagger index (0, 1, 2...) for gentle arrival or departure motion. */
  readonly step?: number;
}

interface HidingPropLayout {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** 'cover' hides an unknown group until answered; 'peek' marks an unknown starting zone. */
  readonly kind: 'cover' | 'peek';
  readonly open: boolean;
}

interface CompareChildSlot {
  readonly row: 'top' | 'bottom';
  readonly x: number;
  readonly y: number;
  readonly count: number;
}

interface TenFrameOutline {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly full: boolean;
}

interface MotionArc {
  readonly id: string;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

interface ZoneRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface SceneSummary {
  /** Solid items currently present in the main setting (including revealed when answered). */
  readonly mainCount: number;
  /** Items arriving from the side. */
  readonly arrivingCount: number;
  /** Faint outline places remaining in the scene (departed spots or missing join-part spots). */
  readonly ghostCount: number;
  /** Items that moved off to the departure side. */
  readonly departedCount: number;
  /** True when an unknown group is hidden behind a setting prop (not yet revealed). */
  readonly hasHiddenCover: boolean;
  /** True when a peeking mystery marker frames an unknown starting group. */
  readonly hasUnknownStartMark: boolean;
  /** Compare top child count. */
  readonly compareTopCount: number;
  /** Compare bottom child count. */
  readonly compareBottomCount: number;
}

export interface SceneLayout {
  readonly setting: StorySetting;
  readonly mode: StoryType;
  readonly items: readonly SceneItem[];
  readonly hidingProp: HidingPropLayout | null;
  readonly compareChildren: readonly [CompareChildSlot, CompareChildSlot] | null;
  readonly compareFrames: readonly TenFrameOutline[];
  readonly startZone: ZoneRect | null;
  readonly arcs: readonly MotionArc[];
  readonly summary: SceneSummary;
}

interface HabitatAnchor {
  /** Center Y for a single horizontal line of objects resting directly on the setting prop. */
  readonly singleRowY: number;
  /** Center Y for a 2-row area of objects in the setting prop. */
  readonly areaCenterY: number;
  /** True when the natural perch is a horizontal line (log, tree branch) for up to 10 items. */
  readonly linearPerch: boolean;
  /** Departure target Y center on the right side (e.g. grass below log, sky above branch). */
  readonly departY: number;
  /** Vertical departure motion bias (negative = fly up, positive = hop down). */
  readonly departDy: number;
}

const HABITATS: Readonly<Record<StorySetting, HabitatAnchor>> = {
  pond: { singleRowY: 256, areaCenterY: 252, linearPerch: false, departY: 230, departDy: -18 },
  log: { singleRowY: 204, areaCenterY: 244, linearPerch: true, departY: 294, departDy: 46 },
  orchard: { singleRowY: 246, areaCenterY: 246, linearPerch: false, departY: 258, departDy: 10 },
  kitchen: { singleRowY: 244, areaCenterY: 246, linearPerch: false, departY: 246, departDy: -10 },
  garden: { singleRowY: 262, areaCenterY: 254, linearPerch: false, departY: 224, departDy: -30 },
  beach: { singleRowY: 262, areaCenterY: 256, linearPerch: false, departY: 212, departDy: -36 },
  picnic: { singleRowY: 248, areaCenterY: 248, linearPerch: false, departY: 250, departDy: 6 },
  treehouse: { singleRowY: 214, areaCenterY: 244, linearPerch: true, departY: 168, departDy: -78 },
};

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

function makeItem(
  id: string,
  role: SceneItemRole,
  x: number,
  y: number,
  size: number,
  index: number,
  extra?: {
    readonly value?: 1 | 10;
    readonly width?: number;
    readonly height?: number;
    readonly isExtra?: boolean;
    readonly fromDx?: number;
    readonly fromDy?: number;
    readonly step?: number;
  },
): SceneItem {
  const value = extra?.value ?? 1;
  const width = extra?.width ?? size;
  const height = extra?.height ?? size;
  return {
    id,
    role,
    x: Math.round(x),
    y: Math.round(y),
    size: Math.round(size),
    value,
    width: Math.round(width),
    height: Math.round(height),
    index,
    ...(extra?.isExtra === true ? { extra: true } : {}),
    ...(extra?.fromDx !== undefined ? { fromDx: Math.round(extra.fromDx) } : {}),
    ...(extra?.fromDy !== undefined ? { fromDy: Math.round(extra.fromDy) } : {}),
    ...(extra?.step !== undefined ? { step: extra.step } : {}),
  };
}

/** Places 1 to 10 individual items inside `box` with guaranteed separation and generous size. */
function placeGrid(
  count: number,
  box: Box,
  maxCols: number,
  preferredSize: number,
  gap: number,
): { readonly positions: readonly { readonly x: number; readonly y: number }[]; readonly size: number } {
  if (count <= 0) return { positions: [], size: preferredSize };
  const cols = Math.min(count, maxCols);
  const rows = Math.ceil(count / cols);
  const boxW = box.right - box.left;
  const boxH = box.bottom - box.top;
  const maxByW = (boxW - Math.max(0, cols - 1) * gap) / cols;
  const maxByH = (boxH - Math.max(0, rows - 1) * gap) / rows;
  const size = Math.max(54, Math.min(preferredSize, Math.floor(Math.min(maxByW, maxByH))));
  const pitchX = size + gap;
  const pitchY = size + gap;
  const totalH = rows * size + (rows - 1) * gap;
  const startY = (box.top + box.bottom) / 2 - totalH / 2 + size / 2;
  const positions: { readonly x: number; readonly y: number }[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const itemsInRow = row === rows - 1 ? count - row * cols : cols;
    const rowW = itemsInRow * size + (itemsInRow - 1) * gap;
    const startX = (box.left + box.right) / 2 - rowW / 2 + size / 2;
    positions.push({ x: startX + col * pitchX, y: startY + row * pitchY });
  }
  return { positions, size };
}

/**
 * Places a count (1 to 20) inside `box`, using a full Ten-Bundle (2 x 5 frame labeled 10) plus
 * loose ones whenever count >= 10, or loose individual items when count < 10.
 */
function layoutQuantityInBox(
  prefix: string,
  count: number,
  box: Box,
  role: SceneItemRole,
  options: {
    readonly orientation: 'horizontal' | 'vertical';
    readonly preferredSize: number;
    readonly fromDx?: number;
    readonly fromDy?: number;
    readonly stepStart?: number;
  },
): SceneItem[] {
  if (count <= 0) return [];
  const items: SceneItem[] = [];
  const stepStart = options.stepStart ?? 0;
  const tens = Math.floor(count / 10);
  const ones = count % 10;

  if (tens === 0) {
    const maxCols = box.right - box.left >= 340 ? Math.min(5, count) : Math.min(3, count);
    const { positions, size } = placeGrid(count, box, maxCols, options.preferredSize, 10);
    for (let i = 0; i < positions.length; i++) {
      const pos = positions[i];
      if (pos === undefined) continue;
      items.push(
        makeItem(`${prefix}-${String(i)}`, role, pos.x, pos.y, size, i, {
          ...(options.fromDx !== undefined ? { fromDx: options.fromDx } : {}),
          ...(options.fromDy !== undefined ? { fromDy: options.fromDy } : {}),
          step: stepStart + i,
        }),
      );
    }
    return items;
  }

  // Two full ten-groups (count === 20).
  if (tens === 2) {
    const cx = (box.left + box.right) / 2;
    const cy = (box.top + box.bottom) / 2;
    const gap = 14;
    if (options.orientation === 'horizontal' && box.right - box.left >= TEN_BUNDLE_W * 2 + gap) {
      for (let tIdx = 0; tIdx < 2; tIdx++) {
        const bx = cx + (tIdx === 0 ? -(TEN_BUNDLE_W / 2 + gap / 2) : TEN_BUNDLE_W / 2 + gap / 2);
        items.push(
          makeItem(`${prefix}-ten-${String(tIdx)}`, role, bx, cy, TEN_BUNDLE_H, tIdx, {
            value: 10,
            width: TEN_BUNDLE_W,
            height: TEN_BUNDLE_H,
            ...(options.fromDx !== undefined ? { fromDx: options.fromDx } : {}),
            ...(options.fromDy !== undefined ? { fromDy: options.fromDy } : {}),
            step: stepStart + tIdx,
          }),
        );
      }
    } else {
      for (let tIdx = 0; tIdx < 2; tIdx++) {
        const by = cy + (tIdx === 0 ? -(TEN_BUNDLE_H / 2 + gap / 2) : TEN_BUNDLE_H / 2 + gap / 2);
        items.push(
          makeItem(`${prefix}-ten-${String(tIdx)}`, role, cx, by, TEN_BUNDLE_H, tIdx, {
            value: 10,
            width: TEN_BUNDLE_W,
            height: TEN_BUNDLE_H,
            ...(options.fromDx !== undefined ? { fromDx: options.fromDx } : {}),
            ...(options.fromDy !== undefined ? { fromDy: options.fromDy } : {}),
            step: stepStart + tIdx,
          }),
        );
      }
    }
    return items;
  }

  // Exactly 1 ten-group (10..19) plus 0..9 loose ones.
  if (ones === 0) {
    const cx = (box.left + box.right) / 2;
    const cy = (box.top + box.bottom) / 2;
    items.push(
      makeItem(`${prefix}-ten-0`, role, cx, cy, TEN_BUNDLE_H, 0, {
        value: 10,
        width: TEN_BUNDLE_W,
        height: TEN_BUNDLE_H,
        ...(options.fromDx !== undefined ? { fromDx: options.fromDx } : {}),
        ...(options.fromDy !== undefined ? { fromDy: options.fromDy } : {}),
        step: stepStart,
      }),
    );
    return items;
  }

  if (options.orientation === 'horizontal' && box.right - box.left >= 390) {
    const bundleCx = box.left + TEN_BUNDLE_W / 2 + 4;
    const bundleCy = (box.top + box.bottom) / 2;
    items.push(
      makeItem(`${prefix}-ten-0`, role, bundleCx, bundleCy, TEN_BUNDLE_H, 0, {
        value: 10,
        width: TEN_BUNDLE_W,
        height: TEN_BUNDLE_H,
        ...(options.fromDx !== undefined ? { fromDx: options.fromDx } : {}),
        ...(options.fromDy !== undefined ? { fromDy: options.fromDy } : {}),
        step: stepStart,
      }),
    );
    const onesBox: Box = {
      left: box.left + TEN_BUNDLE_W + 18,
      right: box.right,
      top: box.top,
      bottom: box.bottom,
    };
    const { positions, size } = placeGrid(ones, onesBox, Math.min(3, ones), 62, 8);
    for (let i = 0; i < positions.length; i++) {
      const pos = positions[i];
      if (pos === undefined) continue;
      items.push(
        makeItem(`${prefix}-one-${String(i)}`, role, pos.x, pos.y, size, i, {
          ...(options.fromDx !== undefined ? { fromDx: options.fromDx } : {}),
          ...(options.fromDy !== undefined ? { fromDy: options.fromDy } : {}),
          step: stepStart + 1 + i,
        }),
      );
    }
    return items;
  }

  // Stacked vertical layout: Ten-Bundle on top, loose ones cleanly underneath.
  const bundleCx = (box.left + box.right) / 2;
  const bundleCy = box.top + TEN_BUNDLE_H / 2 + 2;
  items.push(
    makeItem(`${prefix}-ten-0`, role, bundleCx, bundleCy, TEN_BUNDLE_H, 0, {
      value: 10,
      width: TEN_BUNDLE_W,
      height: TEN_BUNDLE_H,
      ...(options.fromDx !== undefined ? { fromDx: options.fromDx } : {}),
      ...(options.fromDy !== undefined ? { fromDy: options.fromDy } : {}),
      step: stepStart,
    }),
  );
  const onesBox: Box = {
    left: box.left,
    right: box.right,
    top: box.top + TEN_BUNDLE_H + 8,
    bottom: box.bottom,
  };
  const maxCols = ones <= 4 ? ones : box.right - box.left >= 310 ? 5 : ones <= 8 ? 4 : 3;
  const { positions, size } = placeGrid(ones, onesBox, maxCols, 58, 6);
  for (let i = 0; i < positions.length; i++) {
    const pos = positions[i];
    if (pos === undefined) continue;
    items.push(
      makeItem(`${prefix}-one-${String(i)}`, role, pos.x, pos.y, size, i, {
        ...(options.fromDx !== undefined ? { fromDx: options.fromDx } : {}),
        ...(options.fromDy !== undefined ? { fromDy: options.fromDy } : {}),
        step: stepStart + 1 + i,
      }),
    );
  }
  return items;
}

/** Places a single row of items split into a left group and a right group with a gentle gap. */
function layoutSplitSingleRow(
  leftCount: number,
  rightCount: number,
  y: number,
  leftRole: SceneItemRole,
  rightRole: SceneItemRole,
  rightMotion?: { readonly fromDx: number; readonly fromDy: number },
): SceneItem[] {
  const total = leftCount + rightCount;
  const groupGap = total <= 6 ? 44 : 26;
  const itemGap = total <= 6 ? 16 : 8;
  const maxSpan = 880;
  const maxSize = Math.floor((maxSpan - groupGap - Math.max(0, total - 2) * itemGap) / total);
  const size = Math.max(76, Math.min(total <= 5 ? 112 : total <= 6 ? 104 : 84, maxSize));
  const leftW = leftCount * size + Math.max(0, leftCount - 1) * itemGap;
  const rightW = rightCount * size + Math.max(0, rightCount - 1) * itemGap;
  const totalW = leftW + groupGap + rightW;
  const startX = (SCENE_WIDTH - totalW) / 2 + size / 2;

  const items: SceneItem[] = [];
  for (let i = 0; i < leftCount; i++) {
    items.push(makeItem(`left-${String(i)}`, leftRole, startX + i * (size + itemGap), y, size, i));
  }
  const rightStartX = startX + leftW - size / 2 + groupGap + size / 2;
  for (let i = 0; i < rightCount; i++) {
    items.push(
      makeItem(`right-${String(i)}`, rightRole, rightStartX + i * (size + itemGap), y, size, i, {
        ...(rightMotion !== undefined ? { fromDx: rightMotion.fromDx, fromDy: rightMotion.fromDy } : {}),
        step: i,
      }),
    );
  }
  return items;
}

/** Places a single unified sequence of `total` spots where the first `firstPart` have one role and the rest another. */
function layoutTwoPartMain(
  firstCount: number,
  secondCount: number,
  box: Box,
  singleRowY: number,
  linearPerch: boolean,
  firstRole: SceneItemRole,
  secondRole: SceneItemRole,
  secondMotion?: { readonly fromDx: number; readonly fromDy: number },
): SceneItem[] {
  const total = firstCount + secondCount;
  if (total <= 6 || (linearPerch && total <= 10)) {
    const gap = total <= 5 ? 18 : total <= 6 ? 14 : 8;
    const availW = box.right - box.left;
    const size = Math.max(
      76,
      Math.min(total <= 5 ? 110 : total <= 6 ? 100 : 82, Math.floor((availW - (total - 1) * gap) / total)),
    );
    const totalW = total * size + (total - 1) * gap;
    const startX = (box.left + box.right) / 2 - totalW / 2 + size / 2;
    const items: SceneItem[] = [];
    for (let i = 0; i < total; i++) {
      const isSecond = i >= firstCount;
      items.push(
        makeItem(
          isSecond ? `part2-${String(i - firstCount)}` : `part1-${String(i)}`,
          isSecond ? secondRole : firstRole,
          startX + i * (size + gap),
          singleRowY,
          size,
          isSecond ? i - firstCount : i,
          isSecond && secondMotion !== undefined
            ? { fromDx: secondMotion.fromDx, fromDy: secondMotion.fromDy, step: i - firstCount }
            : undefined,
        ),
      );
    }
    return items;
  }

  // Two clean rows of up to 5 items.
  const { positions, size } = placeGrid(total, box, 5, 92, 14);
  return positions.map((pos, i) => {
    const isSecond = i >= firstCount;
    return makeItem(
      isSecond ? `part2-${String(i - firstCount)}` : `part1-${String(i)}`,
      isSecond ? secondRole : firstRole,
      pos.x,
      pos.y,
      size,
      isSecond ? i - firstCount : i,
      isSecond && secondMotion !== undefined
        ? { fromDx: secondMotion.fromDx, fromDy: secondMotion.fromDy, step: i - firstCount }
        : undefined,
    );
  });
}

function summarize(items: readonly SceneItem[], hidingProp: HidingPropLayout | null): SceneSummary {
  let mainCount = 0;
  let arrivingCount = 0;
  let ghostCount = 0;
  let departedCount = 0;
  let compareTopCount = 0;
  let compareBottomCount = 0;

  for (const item of items) {
    switch (item.role) {
      case 'present':
      case 'revealed':
        mainCount += item.value;
        break;
      case 'arriving':
        arrivingCount += item.value;
        break;
      case 'ghost':
        ghostCount += item.value;
        break;
      case 'departed':
        departedCount += item.value;
        break;
      case 'compare-top':
        compareTopCount += item.value;
        break;
      case 'compare-bottom':
        compareBottomCount += item.value;
        break;
    }
  }

  return {
    mainCount,
    arrivingCount,
    ghostCount,
    departedCount,
    hasHiddenCover: hidingProp !== null && hidingProp.kind === 'cover' && !hidingProp.open,
    hasUnknownStartMark: hidingProp !== null && !hidingProp.open,
    compareTopCount,
    compareBottomCount,
  };
}

/** Pure scene builder: maps any StoryLevel + answered state to exact non-overlapping coordinates. */
export function buildSceneLayout(level: StoryLevel, answered: boolean): SceneLayout {
  const habitat = HABITATS[level.setting];
  const { mode, setting, first, second, answer } = level;

  switch (mode) {
    case 'join-result': {
      const total = first + second;
      let items: SceneItem[];
      if (total <= 6 || (habitat.linearPerch && total <= 10)) {
        items = layoutSplitSingleRow(first, second, habitat.singleRowY, 'present', 'arriving', {
          fromDx: 90,
          fromDy: setting === 'treehouse' ? -36 : 0,
        });
      } else if (total <= 10) {
        // Two clean side-by-side clusters in the setting surface.
        const leftBox: Box = { left: 60, right: 470, top: 136, bottom: 360 };
        const rightBox: Box = { left: 530, right: 940, top: 136, bottom: 360 };
        const leftItems = layoutQuantityInBox('left', first, leftBox, 'present', {
          orientation: 'horizontal',
          preferredSize: 90,
        });
        const rightItems = layoutQuantityInBox('right', second, rightBox, 'arriving', {
          orientation: 'horizontal',
          preferredSize: 90,
          fromDx: 86,
          fromDy: 0,
        });
        items = [...leftItems, ...rightItems];
      } else {
        // Numbers 11..20: full ten-groups + loose ones on each side.
        const leftBox: Box = { left: 45, right: 475, top: 120, bottom: 374 };
        const rightBox: Box = { left: 525, right: 955, top: 120, bottom: 374 };
        const leftItems = layoutQuantityInBox('left', first, leftBox, 'present', {
          orientation: 'horizontal',
          preferredSize: 66,
        });
        const rightItems = layoutQuantityInBox('right', second, rightBox, 'arriving', {
          orientation: 'horizontal',
          preferredSize: 66,
          fromDx: 82,
          fromDy: setting === 'treehouse' ? -32 : 0,
        });
        items = [...leftItems, ...rightItems];
      }

      const arrivingItems = items.filter((item) => item.role === 'arriving');
      const minArrivingTop = Math.min(...arrivingItems.map((item) => item.y - item.height / 2));
      const arcY = Math.max(48, minArrivingTop - 16);
      const leftMostArriving = Math.min(...arrivingItems.map((item) => item.x));
      const rightMostArriving = Math.max(...arrivingItems.map((item) => item.x));
      const arcs: MotionArc[] = [
        {
          id: 'join-arc',
          x1: Math.min(956, rightMostArriving + 46),
          y1: arcY,
          x2: Math.max(leftMostArriving, rightMostArriving - 120),
          y2: arcY,
        },
      ];

      return {
        setting,
        mode,
        items,
        hidingProp: null,
        compareChildren: null,
        compareFrames: [],
        startZone: null,
        arcs,
        summary: summarize(items, null),
      };
    }

    case 'separate': {
      const items: SceneItem[] = [];
      let arcFromX = 560;

      if (first <= 10) {
        const mainBox: Box = { left: 50, right: 635, top: 128, bottom: 360 };
        const stayAndGhost =
          first <= 6
            ? layoutTwoPartMain(answer, second, mainBox, habitat.singleRowY, true, 'present', 'ghost')
            : layoutTwoPartMain(answer, second, mainBox, habitat.singleRowY, false, 'present', 'ghost');
        // Keep size >= 78 for small numbers when <= 6 in 585px width.
        items.push(...stayAndGhost);
        const firstGhost = stayAndGhost.find((item) => item.role === 'ghost');
        if (firstGhost !== undefined) {
          arcFromX = firstGhost.x;
        }

        const departTop = Math.max(58, habitat.departY - 125);
        const departBottom = Math.min(392, departTop + 250);
        const departBox: Box = { left: 690, right: 960, top: departTop, bottom: departBottom };
        const departCols = second <= 2 ? second : second <= 4 ? 2 : 3;
        const { positions, size } = placeGrid(second, departBox, departCols, second <= 3 ? 84 : 70, 10);
        for (let i = 0; i < positions.length; i++) {
          const pos = positions[i];
          if (pos === undefined) continue;
          items.push(
            makeItem(`depart-${String(i)}`, 'departed', pos.x, pos.y, size, i, {
              fromDx: -90,
              fromDy: -habitat.departDy,
              step: i,
            }),
          );
        }
      } else {
        // Large separate (first = 11..20): staying (left), faint outlines (middle), departed (right).
        const stayBox: Box = { left: 36, right: 386, top: 116, bottom: 392 };
        const ghostBox: Box = { left: 404, right: 666, top: 116, bottom: 392 };
        const departBox: Box = { left: 696, right: 964, top: 116, bottom: 392 };

        const staying = layoutQuantityInBox('stay', answer, stayBox, 'present', {
          orientation: 'vertical',
          preferredSize: 66,
        });
        const ghosts = layoutQuantityInBox('ghost', second, ghostBox, 'ghost', {
          orientation: 'vertical',
          preferredSize: 58,
        });
        const departed = layoutQuantityInBox('depart', second, departBox, 'departed', {
          orientation: 'vertical',
          preferredSize: 58,
          fromDx: -84,
          fromDy: -habitat.departDy / 2,
        });
        items.push(...staying, ...ghosts, ...departed);
        arcFromX = 536;
      }

      const departedItems = items.filter((item) => item.role === 'departed');
      const mainItems = items.filter((item) => item.role === 'present' || item.role === 'ghost');
      const minTop = Math.min(
        ...departedItems.map((item) => item.y - item.height / 2),
        ...mainItems.map((item) => item.y - item.height / 2),
      );
      const sepArcY = Math.max(46, minTop - 14);
      const firstDeparted = departedItems[0];
      const arcs: MotionArc[] =
        firstDeparted === undefined
          ? []
          : [
              {
                id: 'separate-arc',
                x1: Math.max(460, arcFromX),
                y1: sepArcY,
                x2: Math.max(720, firstDeparted.x),
                y2: sepArcY,
              },
            ];

      return {
        setting,
        mode,
        items,
        hidingProp: null,
        compareChildren: null,
        compareFrames: [],
        startZone: null,
        arcs,
        summary: summarize(items, null),
      };
    }

    case 'join-part': {
      // `first` is the total in all, `second` is the starting group, `answer` is how many joined.
      if (first <= 10) {
        const mainBox: Box = { left: 60, right: 940, top: 132, bottom: 364 };
        const items = layoutTwoPartMain(
          second,
          answer,
          mainBox,
          habitat.singleRowY,
          habitat.linearPerch,
          'present',
          answered ? 'revealed' : 'ghost',
          answered ? { fromDx: 72, fromDy: 0 } : undefined,
        );
        return {
          setting,
          mode,
          items,
          hidingProp: null,
          compareChildren: null,
          compareFrames: [],
          startZone: null,
          arcs: [],
          summary: summarize(items, null),
        };
      }

      // Large join-part (first = 11..20, ages 6 to 12): known start on left, hidden joining group on right.
      const leftBox: Box = { left: 45, right: 475, top: 112, bottom: 382 };
      const rightBox: Box = { left: 525, right: 955, top: 112, bottom: 382 };
      const knownItems = layoutQuantityInBox('known', second, leftBox, 'present', {
        orientation: 'horizontal',
        preferredSize: 66,
      });
      const revealedItems = answered
        ? layoutQuantityInBox('revealed', answer, rightBox, 'revealed', {
            orientation: 'horizontal',
            preferredSize: 66,
            fromDx: 40,
            fromDy: 0,
          })
        : [];
      const hidingProp: HidingPropLayout = {
        x: 740,
        y: 248,
        width: 320,
        height: 204,
        kind: 'cover',
        open: answered,
      };
      const items = [...knownItems, ...revealedItems];
      return {
        setting,
        mode,
        items,
        hidingProp,
        compareChildren: null,
        compareFrames: [],
        startZone: null,
        arcs: [],
        summary: summarize(items, hidingProp),
      };
    }

    case 'compare': {
      const items: SceneItem[] = [];
      const compareFrames: TenFrameOutline[] = [];
      const topChildY = 128;
      const bottomChildY = 304;
      const compareChildren: readonly [CompareChildSlot, CompareChildSlot] = [
        { row: 'top', x: 78, y: topChildY, count: first },
        { row: 'bottom', x: 78, y: bottomChildY, count: second },
      ];

      if (first <= 10) {
        const startLeft = 166;
        const availW = 796;
        const gap = first <= 6 ? 16 : 8;
        const size = Math.max(
          66,
          Math.min(first <= 6 ? 90 : first <= 8 ? 78 : 70, Math.floor((availW - (first - 1) * gap) / first)),
        );
        const pitch = size + gap;
        const firstX = startLeft + size / 2;

        for (let i = 0; i < first; i++) {
          items.push(
            makeItem(`cmp-top-${String(i)}`, 'compare-top', firstX + i * pitch, topChildY, size, i, {
              isExtra: i >= second,
              fromDy: -10,
              step: i,
            }),
          );
        }
        for (let i = 0; i < second; i++) {
          items.push(
            makeItem(`cmp-bot-${String(i)}`, 'compare-bottom', firstX + i * pitch, bottomChildY, size, i, {
              fromDy: -10,
              step: i,
            }),
          );
        }
      } else {
        // Two aligned 2 x 5 ten-frames side by side per child (slots 0..9 left, 10..19 right).
        const size = 60;
        const colPitch = 70;
        const rowPitch = 68;
        const frame1Left = 176;
        const frame2Left = 566;
        const frameW = 5 * colPitch + 12;
        const frameH = 2 * rowPitch + 10;

        const slotPos = (slot: number, rowBaseY: number): { readonly x: number; readonly y: number } => {
          const inSecondFrame = slot >= 10;
          const local = slot % 10;
          const col = local % 5;
          const subRow = Math.floor(local / 5);
          const baseLeft = inSecondFrame ? frame2Left : frame1Left;
          return {
            x: baseLeft + col * colPitch + colPitch / 2,
            y: rowBaseY + subRow * rowPitch,
          };
        };

        const topBaseY = 92;
        const bottomBaseY = 266;

        compareFrames.push(
          {
            id: 'frame-top-1',
            x: frame1Left - 6,
            y: topBaseY - size / 2 - 8,
            width: frameW,
            height: frameH,
            full: first >= 10,
          },
          {
            id: 'frame-top-2',
            x: frame2Left - 6,
            y: topBaseY - size / 2 - 8,
            width: frameW,
            height: frameH,
            full: first >= 20,
          },
          {
            id: 'frame-bot-1',
            x: frame1Left - 6,
            y: bottomBaseY - size / 2 - 8,
            width: frameW,
            height: frameH,
            full: second >= 10,
          },
        );
        if (second > 10) {
          compareFrames.push({
            id: 'frame-bot-2',
            x: frame2Left - 6,
            y: bottomBaseY - size / 2 - 8,
            width: frameW,
            height: frameH,
            full: second >= 20,
          });
        }

        for (let i = 0; i < first; i++) {
          const pos = slotPos(i, topBaseY);
          items.push(
            makeItem(`cmp-top-${String(i)}`, 'compare-top', pos.x, pos.y, size, i, {
              isExtra: i >= second,
              fromDy: -8,
              step: Math.floor(i / 2),
            }),
          );
        }
        for (let i = 0; i < second; i++) {
          const pos = slotPos(i, bottomBaseY);
          items.push(
            makeItem(`cmp-bot-${String(i)}`, 'compare-bottom', pos.x, pos.y, size, i, {
              fromDy: -8,
              step: Math.floor(i / 2),
            }),
          );
        }
      }

      return {
        setting,
        mode,
        items,
        hidingProp: null,
        compareChildren,
        compareFrames,
        startZone: null,
        arcs: [],
        summary: summarize(items, null),
      };
    }

    case 'start-joined': {
      // Unknown start hidden behind setting prop on left; `second` arrive from right.
      const leftBox: Box = { left: 48, right: 465, top: 120, bottom: 380 };
      const linearTop = habitat.linearPerch && second <= 5 ? habitat.singleRowY - 44 : 120;
      const linearBottom = habitat.linearPerch && second <= 5 ? habitat.singleRowY + 44 : 380;
      const rightBox: Box = { left: 505, right: 955, top: linearTop, bottom: linearBottom };
      const hidingProp: HidingPropLayout = {
        x: 256,
        y: habitat.linearPerch ? 218 : 248,
        width: 320,
        height: 204,
        kind: 'cover',
        open: answered,
      };
      const revealedItems = answered
        ? layoutQuantityInBox('start', answer, leftBox, 'revealed', {
            orientation: 'horizontal',
            preferredSize: 70,
          })
        : [];
      const arrivingItems = layoutQuantityInBox('arriving', second, rightBox, 'arriving', {
        orientation: 'horizontal',
        preferredSize: second <= 5 ? 84 : 68,
        fromDx: 84,
        fromDy: setting === 'treehouse' ? -36 : 0,
      });
      const items = [...revealedItems, ...arrivingItems];
      const minArrTop = Math.min(...arrivingItems.map((item) => item.y - item.height / 2));
      const arcY = Math.max(48, minArrTop - 18);
      const firstArriving = arrivingItems[0];
      const arcs: MotionArc[] =
        firstArriving === undefined
          ? []
          : [
              {
                id: 'start-join-arc',
                x1: Math.min(956, firstArriving.x + 150),
                y1: arcY,
                x2: firstArriving.x,
                y2: arcY,
              },
            ];
      return {
        setting,
        mode,
        items,
        hidingProp,
        compareChildren: null,
        compareFrames: [],
        startZone: null,
        arcs,
        summary: summarize(items, hidingProp),
      };
    }

    case 'start-left': {
      // Unknown start (`first + second`): `first` remain solid + `second` faint outlines inside
      // the starting zone (marked with a peeking setting hiding prop & '?'), while `second` move off right.
      const stayBox: Box = { left: 44, right: 388, top: 116, bottom: 392 };
      const ghostBox: Box = { left: 406, right: 662, top: 116, bottom: 392 };
      const departBox: Box = { left: 696, right: 964, top: 116, bottom: 392 };

      const staying = layoutQuantityInBox('stay', first, stayBox, 'present', {
        orientation: 'vertical',
        preferredSize: first <= 5 ? 78 : 66,
      });
      const ghosts = layoutQuantityInBox('ghost', second, ghostBox, 'ghost', {
        orientation: 'vertical',
        preferredSize: second <= 5 ? 70 : 58,
      });
      const departed = layoutQuantityInBox('depart', second, departBox, 'departed', {
        orientation: 'vertical',
        preferredSize: second <= 5 ? 70 : 58,
        fromDx: -84,
        fromDy: -habitat.departDy / 2,
      });
      const items = [...staying, ...ghosts, ...departed];
      const hidingProp: HidingPropLayout = {
        x: setting === 'treehouse' ? 210 : 118,
        y: 66,
        width: 148,
        height: 82,
        kind: 'peek',
        open: answered,
      };
      const startZone: ZoneRect = { x: 34, y: 108, width: 636, height: 288 };
      const firstDeparted = departed[0];
      const arcs: MotionArc[] =
        firstDeparted === undefined
          ? []
          : [
              {
                id: 'start-left-arc',
                x1: 540,
                y1: 88,
                x2: Math.max(720, firstDeparted.x),
                y2: 88,
              },
            ];
      return {
        setting,
        mode,
        items,
        hidingProp,
        compareChildren: null,
        compareFrames: [],
        startZone,
        arcs,
        summary: summarize(items, hidingProp),
      };
    }
  }
}
