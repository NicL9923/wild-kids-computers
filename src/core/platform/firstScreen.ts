/**
 * How a launch is known to have reached a screen. The page logs the mark, the desktop main
 * process answers it with the line, and tools/packaging/smokeLaunch.ts waits for that line.
 */
export const FIRST_SCREEN_MARK = 'wkc:first-screen';
export const FIRST_SCREEN_LINE = 'The first screen painted.';

/** Starts the line the main process prints when the page throws and nothing catches it. */
export const PAGE_ERROR_LINE = 'The page had an uncaught error:';
