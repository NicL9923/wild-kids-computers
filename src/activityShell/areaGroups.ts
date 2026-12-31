import lettersIcon from '../../assets/art/places/groups/letters.svg';
import numbersIcon from '../../assets/art/places/groups/numbers.svg';
import ourWorldIcon from '../../assets/art/places/groups/our-world.svg';
import puzzlesIcon from '../../assets/art/places/groups/puzzles.svg';
import shapesAndBodyIcon from '../../assets/art/places/groups/shapes-and-body.svg';
import {
  AREA_GROUPS,
  type ActivityDefinition,
  type ActivityGroup,
  type AreaId,
} from '../core/activityKit/defineActivity.ts';

/** Groups with fewer activities than this fold into their neighbor for the active band. */
export const MIN_GROUP_SIZE = 4;

export interface ActivityGroupBucket {
  readonly id: ActivityGroup;
  /** The group's own id plus any smaller adjacent groups folded into this bucket. */
  readonly includedGroups: readonly ActivityGroup[];
  readonly activities: readonly ActivityDefinition[];
}

const GROUP_PICTURES: Record<ActivityGroup, string> = {
  letters: lettersIcon,
  numbers: numbersIcon,
  'shapes-and-body': shapesAndBodyIcon,
  puzzles: puzzlesIcon,
  'our-world': ourWorldIcon,
};

/** The picture shown on a group's tab. */
export function groupPicture(group: ActivityGroup): string {
  return GROUP_PICTURES[group];
}

function byOrder(a: ActivityDefinition, b: ActivityDefinition): number {
  return a.order - b.order || a.id.localeCompare(b.id);
}

/**
 * Splits an area's activities for one band into its named groups in tab order. Any group with
 * three or fewer activities folds into its smaller adjacent neighbor (ties go to the previous
 * neighbor), so no band ever shows a tiny orphan page. Areas without groups return an empty list.
 */
export function groupActivities(area: AreaId, activities: readonly ActivityDefinition[]): ActivityGroupBucket[] {
  const order = AREA_GROUPS[area];
  if (order === undefined || activities.length === 0) return [];

  const buckets: { id: ActivityGroup; includedGroups: ActivityGroup[]; activities: ActivityDefinition[] }[] = [];
  for (const id of order) {
    const items = activities.filter((activity) => activity.group === id).toSorted(byOrder);
    if (items.length > 0) buckets.push({ id, includedGroups: [id], activities: items });
  }

  while (buckets.length > 1) {
    // Pick the smallest group under the threshold; ties go to the earlier group.
    let smallIndex = -1;
    let smallCount = MIN_GROUP_SIZE;
    for (let index = 0; index < buckets.length; index += 1) {
      const bucket = buckets[index];
      if (bucket !== undefined && bucket.activities.length < smallCount) {
        smallCount = bucket.activities.length;
        smallIndex = index;
      }
    }
    if (smallIndex < 0) break;

    const small = buckets[smallIndex];
    if (small === undefined) break;
    const prev = buckets[smallIndex - 1];
    const next = buckets[smallIndex + 1];
    const target =
      prev === undefined
        ? next
        : next === undefined
          ? prev
          : prev.activities.length <= next.activities.length
            ? prev
            : next;
    if (target === undefined) break;
    target.activities = [...target.activities, ...small.activities].toSorted(byOrder);
    target.includedGroups = [...target.includedGroups, ...small.includedGroups];
    buckets.splice(smallIndex, 1);
  }

  return buckets;
}

/** The group that holds `anchor`, or the first group when absent. */
export function groupIndexFor(groups: readonly ActivityGroupBucket[], anchor: string | null): number {
  if (anchor === null || groups.length === 0) return 0;
  const found = groups.findIndex((group) => group.activities.some((activity) => activity.id === anchor));
  return found >= 0 ? found : 0;
}
