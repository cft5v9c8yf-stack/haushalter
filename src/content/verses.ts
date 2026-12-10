/**
 * The Bible words of the app, word for word after Luther 1912 (checked against
 * the text in verses.source.test.ts). No other wording, no own texts.
 */
export interface Verse {
  text: string;
  ref: string;
  /** Book, chapter and verse as in the Luther 1912 files: "1Kor 4,2". */
  source: string;
}

export const VERSES = {
  /** The ground of the app; on the week. */
  steward: {
    text: 'Nun sucht man nicht mehr an den Haushaltern, denn daß sie treu erfunden werden.',
    ref: '1. Korinther 4,2',
    source: '1Kor 4,2',
  },
  /** First give: in the plan of the month. */
  giver: {
    text: 'Ein jeglicher nach seiner Willkür, nicht mit Unwillen oder aus Zwang; denn einen fröhlichen Geber hat Gott lieb.',
    ref: '2. Korinther 9,7',
    source: '2Kor 9,7',
  },
} as const satisfies Record<string, Verse>;
