/**
 * Where the app shows the example household: the preview as one file (demo)
 * and the preview web app under /haushalter/vorschau/ (PREVIEW=1). Both start
 * with the example and say so in a line at the top.
 */
export const SHOWS_EXAMPLE = import.meta.env.MODE === 'demo' || __PREVIEW__;
