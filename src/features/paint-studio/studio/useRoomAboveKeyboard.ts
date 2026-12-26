import { useLayoutEffect, type RefObject } from 'react';

/** A visible height this much shorter than the page means an on-screen keyboard covers the rest. */
const KEYBOARD_MIN_HEIGHT = 120;
/** Under this height the paper would be too small to read a word on, so the page stays as it is. */
const MIN_ROOM = 260;
/** Room under the text box for its focus ring. */
const RING_ROOM = 8;

/**
 * An iPad's own keyboard covers the lower half of the page, and the web view then slides the page
 * up to the text box, which takes the paper out of sight. While a child types letters, the paper
 * and the box move into the part that still shows, so each letter is seen landing on the picture.
 * On a phone there is no room for both, and the web view keeps the box in sight as before.
 */
export function useRoomAboveKeyboard(typing: boolean, centerRef: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const center = centerRef.current;
    const viewport = window.visualViewport;
    if (!typing || center === null || viewport === null || viewport === undefined) return undefined;
    const root = document.documentElement;

    const release = () => {
      center.style.removeProperty('height');
      delete center.dataset['aboveKeyboard'];
    };
    const fit = () => {
      const covered = root.clientHeight - viewport.height;
      // Measured against the page, not the screen, so it holds while the page is slid up.
      const top = center.getBoundingClientRect().top - root.getBoundingClientRect().top;
      const room = viewport.height - top - RING_ROOM;
      if (covered < KEYBOARD_MIN_HEIGHT || room < MIN_ROOM) {
        release();
        return;
      }
      center.style.height = `${String(Math.floor(room))}px`;
      center.dataset['aboveKeyboard'] = 'true';
      // Both fit now, so the page has no reason to stay slid up.
      if (viewport.pageTop > 0) window.scrollTo(0, 0);
    };

    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
      release();
    };
  }, [typing, centerRef]);
}
