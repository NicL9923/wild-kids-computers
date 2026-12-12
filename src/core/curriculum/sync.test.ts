import { describe, it, expect } from 'vitest';
import { journalDocument, LocalBackend, mergeSnapshots, sync, type Snapshot } from './sync.ts';

function device(): Snapshot {
  return {
    family: 'home',
    profile: { id: 'fox', band: 'band-3-5', colorId: 'sun', avatarId: 'fox' },
    modified: 1,
    journal: {
      completed: ['five-senses-band-3-5'],
      confirmed: [],
      pages: { anatomy: { modified: 1, fills: ['blue'], lines: [] } },
    },
  };
}

describe('field guide sync', () => {
  it('converges including equal-clock edits, parent confirmations and independent artwork', () => {
    const a = device();
    const b = device();
    a.journal.confirmed.push('five-senses-band-3-5');
    b.journal.completed.push('count-dollars-band-3-5');
    b.profile.band = 'band-6-8';
    b.modified = 2;
    b.journal.pages.anatomy = { modified: 1, fills: ['red'], lines: [] };
    b.journal.pages.time = { modified: 2, fills: [], lines: [{ color: 'green', width: 3, points: [[320, 240]] }] };
    const result = mergeSnapshots(a, b);
    expect(result).toEqual(mergeSnapshots(b, a));
    expect(mergeSnapshots(result, a)).toEqual(result);
    expect(result.profile.band).toBe('band-6-8');
    expect(result.journal).toEqual({
      ...b.journal,
      completed: ['count-dollars-band-3-5', 'five-senses-band-3-5'],
      confirmed: ['five-senses-band-3-5'],
    });
  });
  it('keeps edits during a delayed exchange and retries offline work on reconnect', async () => {
    const backend = new LocalBackend();
    const first = device();
    first.journal.confirmed.push('five-senses-band-3-5');
    await backend.exchange(first);
    let second = device();
    const write = (next: Snapshot) => {
      second = next;
    };
    await expect(sync({ exchange: () => Promise.reject(new Error('offline')) }, () => second, write)).rejects.toThrow(
      'offline',
    );
    const pending = sync(backend, () => second, write);
    second.journal.completed.push('allowance-budget-band-9-12');
    await pending;
    expect(second.journal.completed).toContain('allowance-budget-band-9-12');
    expect(second.journal.confirmed).toEqual(['five-senses-band-3-5']);
    await sync(backend, () => second, write);
    expect((await backend.exchange(first)).journal.completed).toContain('allowance-budget-band-9-12');
  });
  it('separates siblings, families and late replies', async () => {
    const backend = new LocalBackend();
    const first = device();
    await backend.exchange(first);
    for (const other of [
      { ...device(), family: 'elsewhere' },
      { ...device(), profile: { ...first.profile, id: 'bee' } },
    ]) {
      other.journal.completed = [];
      expect((await backend.exchange(other)).journal.completed).toEqual([]);
      expect(() => mergeSnapshots(first, other)).toThrow('mismatch');
      let active = first;
      const pending = sync(
        backend,
        () => active,
        () => {
          throw new Error('should never write');
        },
      );
      active = other;
      await expect(pending).rejects.toThrow('mismatch');
    }
  });
  it.each([null, { confirmed: ['count-dollars-band-3-5'] }, { completed: ['unknown'] }, { completed: ['../escape'] }])(
    'rejects a corrupt journal %j',
    (journal) => {
      expect(() =>
        mergeSnapshots(device(), {
          ...device(),
          journal: journal === null ? null : { ...device().journal, ...journal },
        }),
      ).toThrow(/journal/);
    },
  );
});

it('rejects unknown pages both on disk and from another client before they consume drawing capacity', () => {
  const local = device();
  const extra = { ...local.journal, pages: { foreign: { modified: 0, fills: [], lines: [] } } };
  expect(journalDocument.schema.safeParse({ version: 1, state: extra }).success).toBe(false);
  expect(() => mergeSnapshots(local, { ...local, journal: extra })).toThrow(/pages/);
});

it('rejects a non-palette fill inside a known page', () => {
  const local = device();
  const journal = { ...local.journal, pages: { anatomy: { modified: 0, fills: ['url'], lines: [] } } };
  const result = journalDocument.schema.safeParse({ version: 1, state: journal });
  expect(result.error?.issues[0]?.path).toEqual(['state', 'pages', 'anatomy', 'fills', 0]);
  expect(() => mergeSnapshots(local, { ...local, journal })).toThrow(/fills/);
});
