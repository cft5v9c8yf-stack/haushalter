/**
 * The Bible words of the app, word for word after Luther 1912 (checked against
 * the text in verses.source.test.ts). No other wording, no own texts.
 */
export interface Verse {
  text: string;
  ref: string;
  /** Book, chapter and verse as in the Luther 1912 files: "1Kor 4,2". */
  source: string;
  /** Only part of the verse: each piece between "…" stands word for word in it. */
  part?: true;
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
  // ---------------------------------------------------------------- the planning assistant (0.6.0)
  /** Step 1, Innehalten. */
  earth: {
    text: 'Die Erde ist des HERRN und was darinnen ist, der Erdboden und was darauf wohnt.',
    ref: 'Psalm 24,1',
    source: 'Ps 24,1',
    part: true,
  },
  /** Step 2, looking back and giving thanks. */
  bless: {
    text: 'Lobe den HERRN, meine Seele, und vergiß nicht, was er dir Gutes getan hat',
    ref: 'Psalm 103,2',
    source: 'Ps 103,2',
    part: true,
  },
  /** Step 3, what is entrusted. */
  strength: {
    text: "Sondern gedenke an den HERRN, deinen Gott; denn er ist's, der dir Kräfte gibt …",
    ref: '5. Mose 8,18',
    source: '5Mo 8,18',
    part: true,
  },
  /** Step 4, first give. */
  firstfruits: {
    text: 'Ehre den HERRN von deinem Gut und von den Erstlingen all deines Einkommens',
    ref: 'Sprüche 3,9',
    source: 'Spr 3,9',
    part: true,
  },
  /** Step 5, caring for the house. */
  house: {
    text: 'So aber jemand die Seinen, sonderlich seine Hausgenossen, nicht versorgt, der hat den Glauben verleugnet',
    ref: '1. Timotheus 5,8',
    source: '1Tim 5,8',
    part: true,
  },
  /** Step 5, once a year: going through contracts and subscriptions. */
  content: {
    text: 'Der Wandel sei ohne Geiz; und laßt euch genügen an dem, was da ist.',
    ref: 'Hebräer 13,5',
    source: 'Hebr 13,5',
    part: true,
  },
  /** Step 7, providing ahead. */
  ant: {
    text: 'Gehe hin zur Ameise, du Fauler; siehe ihre Weise an und lerne!',
    ref: 'Sprüche 6,6',
    source: 'Spr 6,6',
  },
  /** Step 7, what we owe: loans and instalment plans (0.7.0). */
  owe: {
    text: 'Seid niemand nichts schuldig, als daß ihr euch untereinander liebt',
    ref: 'Römer 13,8',
    source: 'Röm 13,8',
    part: true,
  },
  /** Step 8, counting the cost. */
  tower: {
    text: "Wer ist aber unter euch, der einen Turm bauen will, und sitzt nicht zuvor und überschlägt die Kosten, ob er's habe, hinauszuführen?",
    ref: 'Lukas 14,28',
    source: 'Lk 14,28',
  },
  /** After the release: God's promise. */
  supply: {
    text: 'Mein Gott aber fülle aus alle eure Notdurft nach seinem Reichtum in der Herrlichkeit in Christo Jesu.',
    ref: 'Philipper 4,19',
    source: 'Phil 4,19',
  },
} as const satisfies Record<string, Verse>;
