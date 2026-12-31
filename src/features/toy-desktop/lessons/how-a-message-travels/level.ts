import { createRandom } from '../../../../core/activityKit/random.ts';
import type { Band } from '../../../../core/bands.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';

export type RouteId = 'north' | 'middle' | 'south';

export interface RouteSpec {
  readonly id: RouteId;
  readonly hops: 1 | 2 | 3;
  readonly blocked: boolean;
  /** Maximum packets this route accepts before congestion; null means unlimited. */
  readonly capacity: number | null;
}

export interface PacketPiece {
  /** 1-based packet sequence number (1..N). */
  readonly num: number;
  readonly emoji: EmojiId;
  readonly tintIndex: number;
}

export type PictureThemeId = 'meadow' | 'ocean' | 'night' | 'picnic';

const PICTURE_THEMES: Readonly<Record<PictureThemeId, readonly EmojiId[]>> = {
  meadow: ['sun', 'cloud', 'flower', 'frog', 'butterfly', 'tree'],
  ocean: ['whale', 'sailboat', 'fish', 'crab', 'island', 'shell'],
  night: ['moon', 'planet', 'rocket', 'owl', 'bat', 'pine-tree'],
  picnic: ['apple', 'basket', 'bread', 'grapes', 'strawberry', 'sunflower'],
};

const THEME_IDS: readonly PictureThemeId[] = ['meadow', 'ocean', 'night', 'picnic'];

export interface MessageTravelLevel {
  readonly difficulty: number;
  readonly theme: PictureThemeId;
  readonly columns: 2 | 3;
  readonly packets: readonly PacketPiece[];
  readonly routes: readonly RouteSpec[];
  /** 1-based packet number that drops in transit and must be resent, or null if none drop. */
  readonly dropPacketNum: number | null;
}

/**
 * Computes arrival order from the routes each packet took. Longer routes arrive later, and if all
 * packets still happened to land in exact 1..N order, swaps the first two so the child always
 * experiences reassembling out-of-order packets.
 */
export function arrivalOrder(
  sent: readonly { readonly num: number; readonly hops: number; readonly order: number }[],
): number[] {
  const ordered = [...sent].toSorted((a, b) => a.hops - b.hops || a.order - b.order).map((entry) => entry.num);
  const inExactOrder = ordered.every((num, idx) => num === idx + 1);
  if (inExactOrder && ordered.length >= 2) {
    const first = ordered[0];
    const second = ordered[1];
    if (first !== undefined && second !== undefined) {
      return [second, first, ...ordered.slice(2)];
    }
  }
  return ordered;
}

export function generateLevel(seed: number, difficulty: number, _band: Band): MessageTravelLevel {
  const random = createRandom(seed);
  const clamped = Math.min(Math.max(Math.round(difficulty), 1), 6);
  const theme = random.pick(THEME_IDS);
  const count = clamped <= 2 ? 4 : 6;
  const columns: 2 | 3 = count === 4 ? 2 : 3;
  const emojis = PICTURE_THEMES[theme].slice(0, count);
  const packets: PacketPiece[] = emojis.map((emoji, index) => ({
    num: index + 1,
    emoji,
    tintIndex: index % 4,
  }));

  let routes: RouteSpec[];
  if (clamped === 1) {
    routes = [
      { id: 'north', hops: 1, blocked: false, capacity: null },
      { id: 'south', hops: 3, blocked: false, capacity: null },
    ];
  } else {
    const hasBlock = clamped === 2 || clamped === 3 || clamped >= 5;
    const blockedId: RouteId | null = hasBlock ? random.pick(['north', 'middle', 'south'] as const) : null;
    const capacity = clamped >= 6 ? 3 : null;
    routes = [
      { id: 'north', hops: 1, blocked: blockedId === 'north', capacity },
      { id: 'middle', hops: 2, blocked: blockedId === 'middle', capacity },
      { id: 'south', hops: 3, blocked: blockedId === 'south', capacity },
    ];
  }

  const dropPacketNum = clamped >= 4 ? random.int(2, count - 1) : null;

  return {
    difficulty: clamped,
    theme,
    columns,
    packets,
    routes,
    dropPacketNum,
  };
}
