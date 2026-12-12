import { describe, it, expect } from 'vitest';
import { LocalBackend, mergeSnapshots, sync, type Snapshot } from './sync.ts';

function device(): Snapshot {
  return {
    family: 'home',
    profile: { id: 'fox', band: 'band-3-5', colorId: 'sun', avatarId: 'fox' },
    modified: 1,
    journal: { completed: ['ears'], confirmed: [], pages: { anatomy: { modified: 1, fills: ['blue'], lines: [] } } },
  };
}

describe('field guide sync', () => {
  it('converges including equal-clock edits, parent confirmations and independent artwork', () => {
    const a = device();
    const b = device();
    a.journal.confirmed.push('ears');
    b.journal.completed.push('clock');
    b.profile.band = 'band-6-8';
    b.modified = 2;
    b.journal.pages.anatomy = { modified: 1, fills: ['red'], lines: [] };
    b.journal.pages.time = { modified: 2, fills: [], lines: [{ color: 'green', width: 3, points: [[320, 240]] }] };
    const result = mergeSnapshots(a, b);
    expect(result).toEqual(mergeSnapshots(b, a));
    expect(mergeSnapshots(result, a)).toEqual(result);
    expect(result.profile.band).toBe('band-6-8');
    expect(result.journal).toEqual({ ...b.journal, completed: ['clock', 'ears'], confirmed: ['ears'] });
  });
  it('keeps edits during a delayed exchange and retries offline work on reconnect', async () => {
    const backend = new LocalBackend();
    const first = device();
    first.journal.confirmed.push('ears');
    await backend.exchange(first);
    let second = device();
    const write = (next: Snapshot) => {
      second = next;
    };
    await expect(sync({ exchange: () => Promise.reject(new Error('offline')) }, () => second, write)).rejects.toThrow(
      'offline',
    );
    const pending = sync(backend, () => second, write);
    second.journal.completed.push('budget');
    await pending;
    expect(second.journal.completed).toContain('budget');
    expect(second.journal.confirmed).toEqual(['ears']);
    await sync(backend, () => second, write);
    expect((await backend.exchange(first)).journal.completed).toContain('budget');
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
  it.each([
    null,
    { confirmed: ['unknown'] },
    { pages: { a: { modified: 0, fills: ['url'], lines: [] } } },
    { completed: ['../escape'] },
  ])('rejects a corrupt journal %j', (journal) => {
    expect(() =>
      mergeSnapshots(device(), { ...device(), journal: journal === null ? null : { ...device().journal, ...journal } }),
    ).toThrow(/journal/);
  });
});
