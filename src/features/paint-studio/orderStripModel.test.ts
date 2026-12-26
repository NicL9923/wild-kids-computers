import { describe, expect, it } from 'vitest';
import { stepOrderStrip, type OrderStripAction, type OrderStripModel } from './orderStripModel.ts';

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function checkStep(before: OrderStripModel, action: OrderStripAction, after: OrderStripModel): string[] {
  const issues: string[] = [];
  const countChanged = before.items.length !== after.items.length;
  const orderChanged = !countChanged && before.items.join(',') !== after.items.join(',');

  if (after.selected !== null && !after.items.includes(after.selected)) {
    issues.push(`selected ${after.selected} missing from items`);
  }
  if (after.carried !== null) {
    if (!after.items.includes(after.carried)) issues.push(`carried ${after.carried} missing from items`);
    if (after.over === after.carried) issues.push(`over equals carried ${after.carried}`);
  } else if (after.over !== null) {
    issues.push(`stale over ${after.over} while idle`);
  }
  if (orderChanged && countChanged) issues.push('one action both reordered and deleted');

  if (action.type === 'clickCard' && before.carried === null) {
    if (orderChanged) issues.push('selecting while idle reordered items');
    if (after.selected !== action.id) issues.push(`click did not select ${action.id}`);
  }
  if (action.type === 'clickCard' && before.carried !== null && action.id !== before.carried) {
    if (after.selected !== before.carried || after.carried !== null) {
      issues.push('placing did not select moved card and clear carry');
    }
  }
  if (action.type === 'replay') {
    if (after.carried !== before.carried) issues.push('replay changed carry');
    if (orderChanged) issues.push('replay reordered items');
    if (after.selected !== before.selected) issues.push('replay changed selection');
    if (before.carried !== null && after.spoken !== 'hint') issues.push('replay missed move hint');
  }
  if (action.type === 'remove' && before.items.length > 1 && before.selected !== null) {
    const expected = before.items.filter((id) => id !== before.selected).join(',');
    if (after.items.join(',') !== expected) issues.push('remove deleted wrong card or reordered rest');
    if (after.carried !== null) issues.push('remove left carry active');
  }
  if (action.type === 'escape') {
    if (after.carried !== null || orderChanged || after.selected !== before.selected) {
      issues.push('escape changed order or selection or kept carry');
    }
  }
  return issues;
}

describe('stepOrderStrip invariants', () => {
  it('ensures one action never causes two changes across 1000 seeded random sequences', () => {
    const rand = mulberry32(20261226);
    const failures: string[] = [];
    for (let trial = 0; trial < 1000; trial++) {
      const count = 2 + Math.floor(rand() * 10);
      const initial = Array.from({ length: count }, (_, i) => `card-${String(i + 1)}`);
      let state: OrderStripModel = {
        items: initial,
        selected: initial[0] ?? null,
        carried: null,
        over: null,
        spoken: 'none',
      };

      for (let step = 0; step < 30; step++) {
        const pick = rand();
        const item = state.items[Math.floor(rand() * state.items.length)] ?? 'card-1';
        const other = state.items[Math.floor(rand() * state.items.length)] ?? 'card-1';
        let action: OrderStripAction;
        if (pick < 0.28) action = { type: 'clickCard', id: item };
        else if (pick < 0.44) action = { type: 'moveButton' };
        else if (pick < 0.56) action = { type: 'drag', sourceId: item, targetId: other };
        else if (pick < 0.68) action = { type: 'arrow', delta: rand() < 0.5 ? -1 : 1 };
        else if (pick < 0.76) action = { type: 'confirmKey' };
        else if (pick < 0.84) action = { type: 'escape' };
        else if (pick < 0.92) action = { type: 'replay' };
        else action = { type: 'remove' };

        const after = stepOrderStrip(state, action);
        for (const issue of checkStep(state, action, after)) {
          failures.push(`trial ${String(trial)} step ${String(step)} (${action.type}): ${issue}`);
        }
        state = after;
      }
    }
    expect(failures).toEqual([]);
  });
});
