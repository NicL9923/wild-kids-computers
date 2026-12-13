import { describe, expect, it, vi } from 'vitest';
import { createManualScheduler } from '../../../core/activityKit/scheduler.ts';
import { createScope } from '../../../core/activityKit/scope.ts';
import { TrashUndo, type TrashOffer } from './trashUndo.ts';

const UNDO_MS = 12_000;

function setup() {
  const scheduler = createManualScheduler({ wall: 0 });
  const scope = createScope(scheduler);
  const purged: string[] = [];
  const shown: (TrashOffer | null)[] = [];
  const restore = vi.fn<(id: string) => Promise<boolean>>();
  const undo = new TrashUndo({
    scope,
    undoMs: UNDO_MS,
    purge: (id) => purged.push(id),
    restore,
    onChange: (offer) => shown.push(offer),
  });
  function visible() {
    const offer = shown.at(-1);
    if (!offer) throw new Error('No undo control to show.');
    undo.visible(offer);
    return offer;
  }
  return { scheduler, scope, undo, purged, shown, visible, restore };
}

describe('the trash undo control', () => {
  it('starts the full interval only when the control appears', () => {
    const { scheduler, undo, purged, shown, visible } = setup();
    undo.trashed('a');
    scheduler.advance(UNDO_MS);
    visible();
    scheduler.advance(UNDO_MS - 1);
    visible();
    expect(purged).toEqual([]);
    scheduler.advance(1);
    expect(purged).toEqual(['a']);
    expect(shown.at(-1)).toBeNull();
  });

  it('replaces a visible offer and purges the replacement just once on close', () => {
    const { scheduler, undo, scope, purged, visible } = setup();
    undo.trashed('a');
    visible();
    scheduler.advance(1000);
    undo.trashed('b');
    expect(visible().id).toBe('b');
    expect(purged).toEqual(['a']);
    scheduler.advance(UNDO_MS - 1);
    expect(purged).toEqual(['a']);
    undo.close();
    scope.dispose();
    scheduler.advance(UNDO_MS);
    undo.close();
    expect(purged).toEqual(['a', 'b']);
  });

  it('keeps unseen deletes across a close, including the rest of a recovered batch', () => {
    const { scheduler, undo, purged, visible } = setup();
    undo.trashed('a');
    undo.trashed('b');
    undo.trashed('c');
    expect(visible().id).toBe('a');
    scheduler.advance(UNDO_MS * 2);
    undo.close();
    expect(purged).toEqual(['a']);
  });

  it('offers the new delete before older recovery entries when replacing an offer', async () => {
    const { undo, purged, visible, restore } = setup();
    restore.mockResolvedValueOnce(true);
    undo.trashed('a');
    undo.trashed('b');
    visible();
    undo.trashed('new', true);
    await undo.bringBack(visible());
    expect(restore.mock.calls).toEqual([['new']]);
    expect(purged).toEqual(['a']);
    expect(visible().id).toBe('b');
  });

  it.each([true, false])('never purges while a restore is pending across close, success = %s', async (success) => {
    const { scheduler, undo, purged, visible, restore, shown } = setup();
    const held = Promise.withResolvers<boolean>();
    restore.mockReturnValueOnce(held.promise);
    undo.trashed('a');
    const offer = visible();
    const first = undo.bringBack(offer);
    await undo.bringBack(offer);
    const busy = visible();
    expect(busy.restoring).toBe(true);
    await undo.bringBack(busy);
    expect(restore.mock.calls).toEqual([['a']]);
    scheduler.advance(UNDO_MS * 2);
    undo.close();
    held.resolve(success);
    await first;
    expect(purged).toEqual([]);
    expect(shown.at(-1)).toBe(busy);
  });

  it('reoffers a failed restore for a full interval and then shows a queued delete', async () => {
    const { scheduler, undo, purged, visible, restore, shown } = setup();
    const held = Promise.withResolvers<boolean>();
    restore.mockReturnValueOnce(held.promise).mockResolvedValueOnce(true);
    undo.trashed('a');
    const first = undo.bringBack(visible());
    undo.trashed('b');
    scheduler.advance(UNDO_MS * 2);
    held.resolve(false);
    await first;
    expect(visible().id).toBe('a');
    scheduler.advance(UNDO_MS - 1);
    await undo.bringBack(visible());
    expect(restore.mock.calls).toEqual([['a'], ['a']]);
    expect(visible().id).toBe('b');
    scheduler.advance(UNDO_MS);
    expect(purged).toEqual(['b']);
    expect(shown.at(-1)).toBeNull();
  });
});
