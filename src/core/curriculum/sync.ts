import { z } from 'zod';
import { modules } from './catalog/index.ts';
import { outlines } from './outlines.ts';
import { isSafeId } from '../platform/names.ts';
import { activityStateDocument, profileSchema } from '../storage/schemas.ts';

const id = z.string().refine(isSafeId);
const lessons = new Set(modules.flatMap((topic) => topic.lessons.map((lesson) => lesson.id)));
const lessonIds = z
  .array(id.refine((key) => lessons.has(key), 'Unknown lesson'))
  .max(1024)
  .transform((values) => [...new Set(values)]);
const revision = z.int().nonnegative();
export const ink = z.enum(['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'white']);
const coordinate = z.int().min(0).max(800);
const stroke = z.strictObject({
  color: ink,
  width: z.int().min(1).max(40),
  points: z
    .array(z.tuple([coordinate, coordinate]))
    .min(1)
    .max(4800),
});
export type Stroke = z.infer<typeof stroke>;
const pageSchema = z
  .strictObject({
    modified: revision,
    fills: z.array(ink.nullable()).max(32),
    lines: z.array(stroke).max(256),
  })
  .refine((page) => page.lines.reduce((count, line) => count + line.points.length, 0) <= 4800);
export type Page = z.infer<typeof pageSchema>;
const progressSchema = z
  .strictObject({
    completed: lessonIds,
    confirmed: lessonIds,
    pages: z.record(
      id.refine((key) => Object.hasOwn(outlines, key), 'Unknown coloring page'),
      pageSchema,
    ),
  })
  .refine((p) => p.confirmed.every((key) => p.completed.includes(key)), 'Only completed lessons can be signed off');
export type Journal = z.infer<typeof progressSchema>;

export const journalDocument = activityStateDocument({
  schema: progressSchema,
  defaults: (): Journal => ({ completed: [], confirmed: [], pages: {} }),
});

const envelope = z.strictObject({
  family: id,
  profile: profileSchema,
  modified: revision,
  journal: progressSchema,
});
export type Snapshot = z.infer<typeof envelope>;

// Equal clocks can occur when two devices edit offline. Compare a stable encoding
// of the validated fields, so both sides pick the same version even then.
function newer<T>(a: T, b: T, first: number, second: number): T {
  return first === second ? (JSON.stringify(a) > JSON.stringify(b) ? a : b) : first > second ? a : b;
}
function union(a: string[], b: string[]): string[] {
  return [...new Set([...a, ...b])].toSorted();
}

export function mergeSnapshots(local: Snapshot, remote: unknown): Snapshot {
  const a = envelope.parse(local);
  const b = envelope.parse(remote);
  if (a.family !== b.family || a.profile.id !== b.profile.id) throw new Error('Family or player mismatch');
  const pages = { ...a.journal.pages };
  for (const [key, page] of Object.entries(b.journal.pages)) {
    const current = Object.hasOwn(pages, key) ? pages[key] : undefined;
    pages[key] = current === undefined ? page : newer(current, page, current.modified, page.modified);
  }
  return envelope.parse({
    family: a.family,
    profile: newer(a.profile, b.profile, a.modified, b.modified),
    modified: Math.max(a.modified, b.modified),
    journal: {
      completed: union(a.journal.completed, b.journal.completed),
      confirmed: union(a.journal.confirmed, b.journal.confirmed),
      pages,
    },
  });
}

// The backend must merge atomically per (family, profile) and return the merged snapshot.
export interface SyncBackend {
  exchange(snapshot: Snapshot): Promise<unknown>;
}

export class LocalBackend implements SyncBackend {
  private readonly copies = new Map<string, Snapshot>();
  exchange(input: Snapshot): Promise<Snapshot> {
    const validated = envelope.parse(input);
    const key = validated.family + '/' + validated.profile.id;
    const merged = mergeSnapshots(validated, this.copies.get(key) ?? validated);
    this.copies.set(key, merged);
    return Promise.resolve(structuredClone(merged));
  }
}

// Re-read after the exchange. A delayed reply cannot erase work done while offline or
// overwrite another player after a profile switch.
export async function sync(backend: SyncBackend, read: () => Snapshot, write: (next: Snapshot) => void): Promise<void> {
  const sent = envelope.parse(read());
  const received = mergeSnapshots(sent, await backend.exchange(sent));
  write(mergeSnapshots(read(), received));
}
