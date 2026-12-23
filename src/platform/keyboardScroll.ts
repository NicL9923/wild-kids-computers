/** What a software keyboard opens for. */
export const EDITABLE = 'input, textarea, [contenteditable]';

/**
 * When to look, in milliseconds after typing ends or the view changes. The keyboard takes about a
 * third of a second to leave. The slide can show later than the last look on a busy device, so the
 * view's own scroll event starts the looks again.
 */
const LOOKS = [0, 100, 300, 600, 1000, 1500];

/**
 * WebKit slides the page up to show a text box above the software keyboard. When the keyboard
 * leaves, the page is drawn back in place, but WebKit can go on answering touches as though it
 * were still slid up, so each tap lands on what is lower down. It can also keep where it slid to as
 * the page's own scroll. Asking for the scroll position from before the keyboard fixes both.
 *
 * Returns a function that stops.
 */
export function keepPageInPlaceAfterTyping(page: Window): () => void {
  const viewport = page.visualViewport;
  if (viewport === null || viewport === undefined) return () => undefined;
  const { document } = page;
  let looks: number[] = [];
  // The page's own scroll from before the keyboard, and whether one has come up since.
  let before: number | null = null;
  let came = false;

  // The zoom is locked, so a view shorter than the page means a keyboard is up. The box can keep
  // the focus after its keyboard has gone, as with the iPad's hide key, so the focus says nothing.
  const keyboardUp = () => viewport.height < document.documentElement.clientHeight - 2;

  const putBack = () => {
    if (keyboardUp()) return;
    // The scroll is compared once, as the keyboard leaves. Later scrolling is the reader's own.
    const moved = came && before !== null && page.scrollY !== before;
    came = false;
    if (viewport.offsetTop < 1 && !moved) return;
    const lowest = Math.max(0, document.documentElement.scrollHeight - viewport.height);
    page.scrollTo(page.scrollX, Math.min(before ?? viewport.pageTop, lowest));
  };
  const cancel = () => {
    for (const look of looks) page.clearTimeout(look);
    looks = [];
  };
  const lookForAWhile = () => {
    cancel();
    looks = LOOKS.map((delay) => page.setTimeout(putBack, delay));
  };
  // Before the keyboard comes: a tap or the focus reaching a box.
  const remember = (event: Event) => {
    if (keyboardUp() || !(event.target instanceof Element) || !event.target.matches(EDITABLE)) return;
    cancel();
    before = page.scrollY;
    came = false;
  };
  const onResize = () => {
    if (keyboardUp()) came = true;
    lookForAWhile();
  };

  document.addEventListener('focusin', remember);
  document.addEventListener('pointerdown', remember, true);
  document.addEventListener('focusout', lookForAWhile);
  viewport.addEventListener('resize', onResize);
  viewport.addEventListener('scroll', lookForAWhile);
  return () => {
    cancel();
    document.removeEventListener('focusin', remember);
    document.removeEventListener('pointerdown', remember, true);
    document.removeEventListener('focusout', lookForAWhile);
    viewport.removeEventListener('resize', onResize);
    viewport.removeEventListener('scroll', lookForAWhile);
  };
}
