import type { ComponentProps } from 'react';

/** Moves focus to a screen's heading as it appears, so focus never drops to the page. */
function arrive(heading: HTMLHeadingElement | null): void {
  // A gate or other dialog over the screen keeps the focus it took.
  if (document.activeElement?.closest('[role="dialog"], [role="alertdialog"]')) return;
  heading?.focus({ preventScroll: true });
}

/**
 * The level 1 heading of a screen, and where a keyboard or screen reader starts on it. Every
 * screen uses this instead of `<h1>`, which tools/sourceRules.test.ts holds. A screen that wants
 * focus elsewhere, such as on a play area, moves it there in an effect, which runs after. Give it
 * a new `key` when one component shows another screen in its place.
 */
export function ScreenHeading({ children, ...props }: Omit<ComponentProps<'h1'>, 'ref' | 'tabIndex'>) {
  return (
    <h1 {...props} ref={arrive} tabIndex={-1} data-screen-heading=''>
      {children}
    </h1>
  );
}
