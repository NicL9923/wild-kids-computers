/** The studio's own timings, in a plain module so end-to-end tests can import them. */

/** How often the studio asks whether the session length is used up. */
export const SESSION_CHECK_MS = 2000;

/** How long painting must pause before a picture saves itself, here and on a Field guide page. */
export const AUTOSAVE_DELAY_MS = 1500;

/** The longest a change waits to be saved when painting never pauses. */
export const AUTOSAVE_MAX_WAIT_MS = 10_000;
