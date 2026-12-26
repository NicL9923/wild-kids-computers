export interface OrderStripModel {
  readonly items: readonly string[];
  readonly selected: string | null;
  readonly carried: string | null;
  readonly over: string | null;
  readonly spoken: 'none' | 'hint';
}

export type OrderStripAction =
  | { readonly type: 'clickCard'; readonly id: string }
  | { readonly type: 'moveButton' }
  | { readonly type: 'drag'; readonly sourceId: string; readonly targetId: string }
  | { readonly type: 'arrow'; readonly delta: -1 | 1 }
  | { readonly type: 'confirmKey' }
  | { readonly type: 'escape' }
  | { readonly type: 'replay' }
  | { readonly type: 'remove' };

function reorder(items: readonly string[], sourceId: string, targetId: string): string[] {
  const from = items.indexOf(sourceId);
  const to = items.indexOf(targetId);
  if (from < 0 || to < 0 || from === to) return [...items];
  const next = [...items];
  const [moved] = next.splice(from, 1);
  if (moved === undefined) return [...items];
  next.splice(to, 0, moved);
  return next;
}

/**
 * Pure transition model for OrderStrip. One action performs at most one state change:
 * - clicking a card with nothing carried selects it; with a card carried, places it there;
 * - drag reorders without selecting any other card;
 * - Replay keeps carry and says the move hint;
 * - Remove deletes only the selected card and cancels any pending carry.
 */
export function stepOrderStrip(state: OrderStripModel, action: OrderStripAction): OrderStripModel {
  switch (action.type) {
    case 'clickCard': {
      if (!state.items.includes(action.id)) return state;
      if (state.carried === null) {
        return { ...state, selected: action.id, spoken: 'none' };
      }
      if (state.carried === action.id) return { ...state, spoken: 'none' };
      const items = reorder(state.items, state.carried, action.id);
      return { items, selected: state.carried, carried: null, over: null, spoken: 'none' };
    }
    case 'moveButton': {
      if (state.carried !== null) return { ...state, carried: null, over: null, spoken: 'none' };
      if (state.selected === null || state.items.length <= 1) return state;
      const valid = state.items.filter((id) => id !== state.selected);
      return { ...state, carried: state.selected, over: valid[0] ?? null, spoken: 'hint' };
    }
    case 'drag': {
      if (action.sourceId === action.targetId) return state;
      const items = reorder(state.items, action.sourceId, action.targetId);
      return { items, selected: action.sourceId, carried: null, over: null, spoken: 'none' };
    }
    case 'arrow': {
      if (state.carried === null) return state;
      const valid = state.items.filter((id) => id !== state.carried);
      if (valid.length === 0) return state;
      const index = state.over === null ? -1 : valid.indexOf(state.over);
      const nextOver = valid[(index + action.delta + valid.length) % valid.length] ?? null;
      return { ...state, over: nextOver, spoken: 'none' };
    }
    case 'confirmKey': {
      if (state.carried === null || state.over === null) return state;
      const items = reorder(state.items, state.carried, state.over);
      return { items, selected: state.carried, carried: null, over: null, spoken: 'none' };
    }
    case 'escape':
      return state.carried === null ? state : { ...state, carried: null, over: null, spoken: 'none' };
    case 'replay':
      return state.carried === null ? { ...state, spoken: 'none' } : { ...state, spoken: 'hint' };
    case 'remove': {
      if (state.selected === null || state.items.length <= 1) return state;
      const index = state.items.indexOf(state.selected);
      if (index < 0) return state;
      const items = state.items.filter((id) => id !== state.selected);
      const nextSelected = items[Math.min(index, items.length - 1)] ?? null;
      return { items, selected: nextSelected, carried: null, over: null, spoken: 'none' };
    }
  }
}
