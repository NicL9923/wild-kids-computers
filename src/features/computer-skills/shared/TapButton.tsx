import { useRef, type ComponentProps } from 'react';
import { liftedInside } from './pointer.ts';

type TapButtonProps = Omit<
  ComponentProps<'button'>,
  'type' | 'onClick' | 'onPointerDown' | 'onPointerUp' | 'onPointerCancel'
> & {
  readonly onTap: (element: HTMLButtonElement) => void;
  /** Counts any mouse button as soon as it goes down, forgiving slip-offs and right-clicks. */
  readonly anyMouseDown?: boolean;
};

/**
 * A button that forgives a small child's finger. A browser drops the click when a finger wobbles,
 * so a finger or pencil counts as soon as it lifts over the button it came down on. A mouse and a
 * keyboard go by the click, unless `anyMouseDown` is set, in which case any mouse button counts on
 * pointer down. Its CSS needs `touch-action: none` or `manipulation`.
 */
export function TapButton({ onTap, anyMouseDown = false, children, ...rest }: TapButtonProps) {
  /** The finger now down on the button. */
  const down = useRef<number | null>(null);
  /** True once a pointer press counted, so the click that may follow does not count again. */
  const counted = useRef(false);
  return (
    <button
      {...rest}
      type='button'
      onPointerDown={(event) => {
        counted.current = false;
        if (event.pointerType === 'mouse') {
          if (anyMouseDown) {
            counted.current = true;
            onTap(event.currentTarget);
          }
          return;
        }
        down.current = event.pointerId;
      }}
      onPointerUp={(event) => {
        if (down.current !== event.pointerId) return;
        down.current = null;
        if (!liftedInside(event)) return;
        counted.current = true;
        onTap(event.currentTarget);
      }}
      onPointerCancel={() => {
        down.current = null;
      }}
      onClick={(event) => {
        // A keyboard click has no count, and always stands.
        if (counted.current && event.detail > 0) {
          counted.current = false;
          return;
        }
        onTap(event.currentTarget);
      }}
    >
      {children}
    </button>
  );
}
