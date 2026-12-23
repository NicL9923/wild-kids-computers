/** What a software keyboard opens for. */
export const EDITABLE = 'input, textarea, [contenteditable]';

/**
 * When to look, in milliseconds after typing ends or the view changes. The keyboard takes about a
 * third of a second to leave. The slide can show later than the last look on a busy device, so the
 * view's own scroll event starts the looks again.
 */
const LOOKS = [0, 100, 300, 600, 1000, 1500];

/**
 * How long a tapped box may take to bring the keyboard, in milliseconds. It never comes for a
 * slider, for a swipe that starts on a box, or with a hardware keyboard.
 */
const OPENING_MS = 1500;

/** The box a tap or the focus reaches, also through the box's label. */
function boxOf(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;
  const box = target.closest(EDITABLE) ?? target.closest('label')?.control ?? null;
  return box?.matches(EDITABLE) === true ? box : null;
}

/**
 * WebKit slides the page up to show a text box above the software keyboard. When the keyboard
 * leaves, the page is drawn back in place, but WebKit can go on answering touches as though it
 * were still slid up, so each tap lands on what is lower down. It can also keep where it slid to as
 * the page's own scroll. Asking for the scroll position the reader left it at fixes both.
 *
 * Returns a function that stops.
 */
export function keepPageInPlaceAfterTyping(page: Window): () => void {
  const viewport = page.visualViewport;
  if (viewport === null || viewport === undefined) return () => undefined;
  const { document } = page;
  let looks: number[] = [];
  /** Where the reader has the page, whatever the keyboard does to it. */
  let place = page.scrollY;
  /** The keyboard has been up, and the page is not back in its place yet. */
  let came = false;
  /** The box that was tapped or focused, while its keyboard may be on its way. */
  let asked: Element | null = null;
  let waiting = 0;

  // The zoom is locked, so a view shorter than the page means a keyboard is up. The box can keep
  // the focus after its keyboard has gone, as with the iPad's hide key, so the focus says nothing.
  const keyboardUp = () => viewport.height < document.documentElement.clientHeight - 2;
  /** The page may already slide for a keyboard that has not shown yet. */
  const opening = () => asked !== null && asked === document.activeElement;
  const slid = () => viewport.offsetTop >= 1;

  const putBack = () => {
    if (keyboardUp() || opening()) return;
    // The scroll is compared once, as the keyboard leaves. Later scrolling is the reader's own.
    const moved = came && page.scrollY !== place;
    came = false;
    if (!slid() && !moved) return;
    const lowest = Math.max(0, document.documentElement.scrollHeight - viewport.height);
    // A shorter screen may have come since, so its end is the place now.
    place = Math.min(place, lowest);
    page.scrollTo(page.scrollX, place);
  };
  const cancel = () => {
    for (const look of looks) page.clearTimeout(look);
    looks = [];
  };
  const lookForAWhile = () => {
    cancel();
    looks = LOOKS.map((delay) => page.setTimeout(putBack, delay));
  };
  const keepPlace = () => {
    if (!came && !slid()) place = page.scrollY;
  };
  const onPageScroll = () => {
    if (!keyboardUp() && !opening()) keepPlace();
  };
  const stopWaiting = () => {
    page.clearTimeout(waiting);
    asked = null;
  };
  // Before the keyboard comes: a tap or the focus reaching a box.
  const onAsked = (event: Event) => {
    const box = boxOf(event.target);
    if (box === null || keyboardUp()) return;
    cancel();
    // With the keyboard on its way already, the page may have slid.
    if (!opening()) keepPlace();
    stopWaiting();
    asked = box;
    waiting = page.setTimeout(() => {
      asked = null;
      keepPlace();
      lookForAWhile();
    }, OPENING_MS);
  };
  const onResize = () => {
    if (keyboardUp()) {
      came = true;
      stopWaiting();
    }
    lookForAWhile();
  };
  const onFocusOut = () => {
    stopWaiting();
    lookForAWhile();
  };

  document.addEventListener('focusin', onAsked);
  document.addEventListener('pointerdown', onAsked, true);
  document.addEventListener('focusout', onFocusOut);
  page.addEventListener('scroll', onPageScroll);
  viewport.addEventListener('resize', onResize);
  viewport.addEventListener('scroll', lookForAWhile);
  return () => {
    cancel();
    stopWaiting();
    document.removeEventListener('focusin', onAsked);
    document.removeEventListener('pointerdown', onAsked, true);
    document.removeEventListener('focusout', onFocusOut);
    page.removeEventListener('scroll', onPageScroll);
    viewport.removeEventListener('resize', onResize);
    viewport.removeEventListener('scroll', lookForAWhile);
  };
}
