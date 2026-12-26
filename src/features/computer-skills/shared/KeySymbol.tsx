/** The drawn symbols on keys, centred on the origin in a space 100 units tall. */

export type SymbolName = 'arrow' | 'enter' | 'backspace' | 'forward-delete' | 'tab' | 'shift' | 'caps-lock';

const PATHS: Readonly<Record<SymbolName, string>> = {
  arrow: 'M0 -22 L18 0 H7 V20 H-7 V0 H-18 Z',
  enter: 'M26 -22 V6 H-22 m14 -14 l-14 14 l14 14',
  backspace: 'M28 0 H-26 m14 -14 l-14 14 l14 14',
  'forward-delete': 'M-28 0 H26 m-14 -14 l14 14 l-14 14',
  tab: 'M-26 0 H22 m-14 -14 l14 14 l-14 14 M26 -16 V16',
  shift: 'M0 -24 L22 0 H10 V20 H-10 V0 H-22 Z',
  'caps-lock': 'M0 -24 L20 -3 H9 V9 H-9 V-3 H-20 Z M-9 17 H9',
};

export function KeySymbol({ symbol, transform }: { readonly symbol: SymbolName; readonly transform?: string }) {
  const filled = symbol === 'arrow';
  return <path className={filled ? 'keypic-symbol' : 'keypic-stroke'} d={PATHS[symbol]} transform={transform} />;
}
