/**
 * Texts of prayer for the planning assistant. Only public-domain texts, word
 * for word, and texts Andreas gives; no own texts (CLAUDE.md).
 *
 * The fourth petition with Luther's explanation is taken from the checked
 * Small Catechism of the sister app Henoch (src/content/catechism.ts there),
 * traditional wording.
 */
export const FOURTH_PETITION = {
  title: 'Die vierte Bitte',
  words: 'Unser täglich Brot gib uns heute.',
  qa: [
    [
      'Was ist das?',
      'Gott gibt täglich Brot, auch wohl ohne unsere Bitte, allen bösen Menschen; aber wir bitten in diesem Gebet, daß er uns erkennen lasse und mit Danksagung empfahen unser täglich Brot.',
    ],
    [
      'Was heißt denn täglich Brot?',
      'Alles, was zur Leibes Nahrung und Nothdurft gehört, als Essen, Trinken, Kleider, Schuh, Haus, Hof, Acker, Vieh, Geld, Gut, fromm Gemahl, fromme Kinder, fromm Gesinde, fromme und treue Oberherren, gut Regiment, gut Wetter, Friede, Gesundheit, Zucht, Ehre, gute Freunde, getreue Nachbarn und desgleichen.',
    ],
  ],
} as const;

/**
 * The prayer before planning the month, from Andreas (11.12.2026). The first
 * stanza of "Großer Gott, wir loben dich" (Ignaz Franz, 1771) word for word;
 * then sentences of Augustine, Confessions X,29 and X,31 (translation of
 * Otto F. Lachmann, 1888), smoothed into a prayer at Andreas' request, with
 * Phil 4,11-13 after Luther 1912. Each part is a paragraph; line breaks inside
 * a part stay.
 */
export const PLANNING_PRAYER: { title: string; parts: readonly string[]; source: string } | null = {
  title: 'Gebet vor der Planung',
  parts: [
    'Großer Gott, wir loben dich,\nHerr, wir preisen deine Stärke.\nVor dir neigt die Erde sich\nund bewundert deine Werke.\nWie du warst vor aller Zeit,\nso bleibst du in Ewigkeit.',
    'Alle meine Hoffnung ruht allein auf Deinem großen Erbarmen. Gib, was Du befiehlst, und befiehl, was Du willst.',
    'Lehre mich, was Paulus gelernt hat: beides, übrighaben und Mangel leiden. Stärke mich, dass auch ich sagen kann: Ich vermag alles durch den, der mich mächtig macht, Christus.',
    'Gib, was Du befiehlst, und befiehl, was Du willst. Amen.',
  ],
  source: 'Ignaz Franz (1771); nach Augustinus, Bekenntnisse X, mit Philipper 4,11–13.',
};
