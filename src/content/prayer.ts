/**
 * Texts of prayer for the planning assistant. Only public-domain Lutheran
 * texts, word for word; no own texts (CLAUDE.md).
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
 * A prayer before planning the month.
 * [TEXT VON ANDREAS: Gebet vor der Planung des Monats]
 * Until it is there, the assistant shows the fourth petition alone.
 */
export const PLANNING_PRAYER: { text: string; source: string } | null = null;
