/**
 * A family for the preview: father, mother and four children. The father
 * works, and the family gets Kindergeld for four children (259 € each from
 * January 2026). Set up on 1 January 2026; January to November entered and
 * closed with the real rules; December under way, as on the 10th.
 *
 * The amounts follow what a family of six in Germany spends on average
 * (rent, food for six, a car, school and clubs), varied from month to month
 * with a fixed seed, so that every build shows the same year. The tests use
 * the household of the concept (example.ts), not this one.
 */
import { addBooking, confirmFixed, type BookingInput } from './actions';
import { dayInMonth, daysInMonth, type IsoDate, type MonthId } from './dates';
import { saveEvaluation } from './evaluation';
import { balances, fixedStatus, monthlyPots, openMonth, potRest, savingsPots } from './ledger';
import type { Household } from './model';
import { euro } from './money';
import { closeMonth, draftPlan, nextToPlan, releaseMonth, summarizePlan, type LeftoverChoice } from './monthFlow';
import { setupHousehold } from './setup';

// ------------------------------------------------------------------ the family

const SALARY = 3480;
const KINDERGELD = 4 * 259;
const GIVING = 360;

const FIXED = [
  { name: 'Miete', amount: euro(1380), day: 1 },
  { name: 'Strom und Gas', amount: euro(210), day: 3 },
  { name: 'Versicherungen', amount: euro(140), day: 5 },
  { name: 'Internet und Handy', amount: euro(85), day: 5 },
  { name: 'Kita und Schulessen', amount: euro(165), day: 10 },
  { name: 'Vereine und Musikschule', amount: euro(90), day: 15 },
  { name: 'Bausparvertrag', amount: euro(50), day: 15 },
] as const;

const YEARLY = [
  { name: 'Kfz-Versicherung', amount: euro(540), day: 2, month: 1 },
  { name: 'Rundfunkbeitrag', amount: euro(220.32), day: 15, month: 2 },
  { name: 'Kfz-Steuer', amount: euro(180), day: 10, month: 4 },
] as const;

const PLANS = {
  Lebensmittel: 1050,
  Tanken: 200,
  Haushalt: 150,
  Kleidung: 110,
  'Kinder und Schule': 80,
  Unvorhergesehenes: 100,
} as const;
type PotName = keyof typeof PLANS;

const URLAUB_RATE = 175;

// ------------------------------------------------------------------ helpers

let clock = 0;
const at = (date: string) => `${date}T12:00:${String(clock++ % 60).padStart(2, '0')}.000Z`;

/** A fixed seed: the same year in every build. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const potId = (h: Household, name: string) => h.pots.find((p) => p.name === name)!.id;

function book(h: Household, input: Omit<BookingInput, 'potId'> & { pot?: string }): Household {
  const { pot, ...rest } = input;
  return addBooking(h, { ...rest, potId: pot ? potId(h, pot) : undefined }, at(input.date));
}

function confirmDue(h: Household, until: IsoDate): Household {
  const month = openMonth(h)!;
  for (const s of fixedStatus(h, month))
    if (s.state === 'open' && s.item.day !== undefined && dayInMonth(month.id, s.item.day) <= until)
      h = confirmFixed(h, s.item.fixedCostId, { date: dayInMonth(month.id, s.item.day) }, at(until));
  return h;
}

/** Splits a sum into purchases by their weight, each a little different. */
function split(total: number, weights: readonly number[], rnd: () => number): number[] {
  const w = weights.map((x) => x * (0.8 + rnd() * 0.4));
  const all = w.reduce((a, b) => a + b, 0);
  return w.map((x) => Math.max(1, Math.round((total * x) / all * 100) / 100));
}

interface Purchase {
  pot: PotName;
  tags: string[];
  weight: number;
  till?: 'cash' | 'account';
}

const FOOD: Purchase[] = [
  { pot: 'Lebensmittel', tags: ['Aldi', 'Wocheneinkauf'], weight: 4 },
  { pot: 'Lebensmittel', tags: ['Aldi', 'Wocheneinkauf'], weight: 4 },
  { pot: 'Lebensmittel', tags: ['Aldi', 'Wocheneinkauf'], weight: 4 },
  { pot: 'Lebensmittel', tags: ['Aldi', 'Wocheneinkauf'], weight: 4 },
  { pot: 'Lebensmittel', tags: ['Lidl'], weight: 1.4 },
  { pot: 'Lebensmittel', tags: ['Lidl'], weight: 1.4 },
  { pot: 'Lebensmittel', tags: ['Rewe'], weight: 1.2 },
  { pot: 'Lebensmittel', tags: ['Rewe'], weight: 1.2 },
  { pot: 'Lebensmittel', tags: ['Bäcker'], weight: 0.3, till: 'cash' },
  { pot: 'Lebensmittel', tags: ['Bäcker'], weight: 0.3, till: 'cash' },
  { pot: 'Lebensmittel', tags: ['Bäcker'], weight: 0.3, till: 'cash' },
  { pot: 'Lebensmittel', tags: ['Bäcker'], weight: 0.3, till: 'cash' },
  { pot: 'Lebensmittel', tags: ['Wochenmarkt'], weight: 0.6, till: 'cash' },
  { pot: 'Lebensmittel', tags: ['Wochenmarkt'], weight: 0.6, till: 'cash' },
  { pot: 'Lebensmittel', tags: ['Metzger'], weight: 0.9 },
];

const FUEL: Purchase[] = [
  { pot: 'Tanken', tags: ['Aral'], weight: 1 },
  { pot: 'Tanken', tags: ['Shell'], weight: 1 },
  { pot: 'Tanken', tags: ['Jet'], weight: 1 },
];

const HOUSE: Purchase[] = [
  { pot: 'Haushalt', tags: ['dm', 'Drogerie'], weight: 2 },
  { pot: 'Haushalt', tags: ['dm', 'Drogerie'], weight: 1.6 },
  { pot: 'Haushalt', tags: ['Rossmann', 'Drogerie'], weight: 1.2 },
  { pot: 'Haushalt', tags: ['Windeln'], weight: 1.4 },
];

/** Clothes follow the seasons: little in winter, much in spring and autumn. */
const CLOTHES_SEASON = [0.5, 0.4, 1.3, 1.5, 0.9, 0.7, 0.6, 1.1, 1.7, 1.5, 0.9, 0.6];
const CLOTHES: Purchase[][] = [
  [{ pot: 'Kleidung', tags: ['Second Hand'], weight: 1, till: 'cash' }],
  [{ pot: 'Kleidung', tags: ['C&A'], weight: 1 }],
  [
    { pot: 'Kleidung', tags: ['Deichmann', 'Kinderschuhe'], weight: 2 },
    { pot: 'Kleidung', tags: ['C&A'], weight: 1 },
  ],
  [
    { pot: 'Kleidung', tags: ['Kinderschuhe'], weight: 1.4 },
    { pot: 'Kleidung', tags: ['Second Hand'], weight: 1, till: 'cash' },
  ],
  [{ pot: 'Kleidung', tags: ['C&A'], weight: 1 }],
  [{ pot: 'Kleidung', tags: ['Badesachen'], weight: 1 }],
  [{ pot: 'Kleidung', tags: ['Second Hand'], weight: 1, till: 'cash' }],
  [
    { pot: 'Kleidung', tags: ['Deichmann', 'Kinderschuhe'], weight: 2 },
    { pot: 'Kleidung', tags: ['C&A'], weight: 1 },
  ],
  [
    { pot: 'Kleidung', tags: ['Winterjacken'], weight: 2.5 },
    { pot: 'Kleidung', tags: ['Kinderschuhe'], weight: 1.4 },
  ],
  [
    { pot: 'Kleidung', tags: ['Winterjacken'], weight: 1.5 },
    { pot: 'Kleidung', tags: ['Second Hand'], weight: 1, till: 'cash' },
  ],
  [{ pot: 'Kleidung', tags: ['C&A'], weight: 1 }],
  [{ pot: 'Kleidung', tags: ['Second Hand'], weight: 1, till: 'cash' }],
];

/** Children and school, month by month: birthdays, school things, outings. */
const CHILDREN: [number, Purchase[]][] = [
  [45, [{ pot: 'Kinder und Schule', tags: ['Schulsachen'], weight: 1 }]],
  [60, [{ pot: 'Kinder und Schule', tags: ['Fasching'], weight: 1 }]],
  [
    140,
    [
      { pot: 'Kinder und Schule', tags: ['Geburtstag', 'Geschenk'], weight: 2 },
      { pot: 'Kinder und Schule', tags: ['Geburtstag', 'Kindergeburtstag'], weight: 1.2 },
    ],
  ],
  [55, [{ pot: 'Kinder und Schule', tags: ['Ausflug'], weight: 1 }]],
  [70, [{ pot: 'Kinder und Schule', tags: ['Ausflug', 'Zoo'], weight: 1 }]],
  [
    210,
    [
      { pot: 'Kinder und Schule', tags: ['Klassenfahrt'], weight: 2.4 },
      { pot: 'Kinder und Schule', tags: ['Geburtstag', 'Geschenk'], weight: 1.4 },
    ],
  ],
  [50, [{ pot: 'Kinder und Schule', tags: ['Freibad'], weight: 1, till: 'cash' }]],
  [
    260,
    [
      { pot: 'Kinder und Schule', tags: ['Schulsachen', 'Schulanfang'], weight: 2.6 },
      { pot: 'Kinder und Schule', tags: ['Geburtstag', 'Geschenk'], weight: 1.2 },
    ],
  ],
  [95, [{ pot: 'Kinder und Schule', tags: ['Schulsachen'], weight: 1 }]],
  [45, [{ pot: 'Kinder und Schule', tags: ['Laterne', 'Basteln'], weight: 1 }]],
  [
    130,
    [
      { pot: 'Kinder und Schule', tags: ['Geburtstag', 'Geschenk'], weight: 1.6 },
      { pot: 'Kinder und Schule', tags: ['Geburtstag', 'Kindergeburtstag'], weight: 1 },
    ],
  ],
  [160, [{ pot: 'Kinder und Schule', tags: ['Weihnachten', 'Geschenk'], weight: 1 }]],
];

/** What nobody planned: the pharmacy most months, a repair now and then. */
const UNFORESEEN: [number, Purchase[]][] = [
  [38, [{ pot: 'Unvorhergesehenes', tags: ['Apotheke'], weight: 1 }]],
  [64, [{ pot: 'Unvorhergesehenes', tags: ['Apotheke'], weight: 1 }]],
  [25, [{ pot: 'Unvorhergesehenes', tags: ['Apotheke'], weight: 1 }]],
  [0, []],
  [118, [{ pot: 'Unvorhergesehenes', tags: ['Fahrrad', 'Reparatur'], weight: 1 }]],
  [30, [{ pot: 'Unvorhergesehenes', tags: ['Apotheke'], weight: 1 }]],
  [0, []],
  [42, [{ pot: 'Unvorhergesehenes', tags: ['Arzt', 'Zuzahlung'], weight: 1 }]],
  [20, [{ pot: 'Unvorhergesehenes', tags: ['Apotheke'], weight: 1 }]],
  [186, [{ pot: 'Unvorhergesehenes', tags: ['Waschmaschine', 'Reparatur'], weight: 1 }]],
  [48, [{ pot: 'Unvorhergesehenes', tags: ['Apotheke'], weight: 1 }]],
  [35, [{ pot: 'Unvorhergesehenes', tags: ['Apotheke'], weight: 1 }]],
];

interface Planned extends Purchase {
  date: IsoDate;
  amount: number;
}

/** Everything the family buys in a month, each on its day. */
function monthPurchases(month: MonthId, rnd: () => number): Planned[] {
  const m = Number(month.slice(5, 7));
  const days = daysInMonth(month);
  const out: Planned[] = [];
  const spread = (total: number, list: Purchase[]) => {
    if (total <= 0 || list.length === 0) return;
    const amounts = split(total, list.map((p) => p.weight), rnd);
    list.forEach((p, i) => {
      // Spread over the month, each a little off its place.
      const day = Math.min(days, Math.max(1, Math.round(((i + 0.5) / list.length) * days + (rnd() - 0.5) * 4)));
      out.push({ ...p, date: dayInMonth(month, day), amount: amounts[i]! });
    });
  };
  // December brings more for the table.
  spread(PLANS.Lebensmittel * (m === 12 ? 1.08 : 0.9 + rnd() * 0.12), FOOD);
  spread(PLANS.Tanken * (0.82 + rnd() * 0.2), FUEL.slice(0, 2 + Math.round(rnd())));
  spread(PLANS.Haushalt * (0.8 + rnd() * 0.22), HOUSE);
  spread(PLANS.Kleidung * CLOTHES_SEASON[m - 1]!, CLOTHES[m - 1]!);
  spread(CHILDREN[m - 1]![0], CHILDREN[m - 1]![1]);
  spread(UNFORESEEN[m - 1]![0], UNFORESEEN[m - 1]![1]);
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

function enter(h: Household, list: Planned[]): Household {
  for (const p of list)
    h = book(h, { date: p.date, amount: euro(p.amount), kind: 'expense', till: p.till ?? 'account', pot: p.pot, tags: p.tags });
  return h;
}

/** Money for the wallet at the start of the month: what is paid in cash, rounded up to 20 €. */
function withdraw(h: Household, month: MonthId, until: IsoDate, list: Planned[]): Household {
  const date = dayInMonth(month, 2);
  const cash = list.filter((p) => p.till === 'cash').reduce((a, p) => a + p.amount, 0);
  if (date <= until && cash > 0) h = book(h, { date, amount: euro(Math.ceil(cash / 20) * 20), kind: 'withdrawal', till: 'account' });
  return h;
}

function incomes(h: Household, month: MonthId, until: IsoDate): Household {
  const kindergeld = dayInMonth(month, 12);
  if (kindergeld <= until) h = book(h, { date: kindergeld, amount: euro(KINDERGELD), kind: 'income', till: 'account', note: 'Kindergeld' });
  // Christmas money with the November salary.
  const salary = dayInMonth(month, Math.min(28, daysInMonth(month)));
  if (salary <= until) {
    h = book(h, { date: salary, amount: euro(SALARY), kind: 'income', till: 'account', note: 'Gehalt' });
    if (month.endsWith('-11')) h = book(h, { date: salary, amount: euro(1450), kind: 'income', till: 'account', note: 'Weihnachtsgeld' });
  }
  return h;
}

/** A month from its first day to `until`. */
function live(h: Household, month: MonthId, until: IsoDate, rnd: () => number): Household {
  const list = monthPurchases(month, rnd);
  h = confirmDue(h, until);
  h = withdraw(h, month, until, list);
  h = enter(
    h,
    list.filter((p) => p.date <= until),
  );
  // The holiday in August is paid from what was put aside for it.
  if (month.endsWith('-08') && dayInMonth(month, 3) <= until)
    h = book(h, { date: dayInMonth(month, 3), amount: euro(1390), kind: 'expense', till: 'account', pot: 'Urlaub', tags: ['Ferienwohnung', 'Urlaub'] });
  return incomes(h, month, until);
}

/** Closes the month: what is left in a pot goes into the reserve. */
function close(h: Household, month: MonthId): Household {
  const open = openMonth(h)!;
  const leftovers: Record<string, LeftoverChoice> = {};
  const reserve = savingsPots(h).find((p) => p.kind === 'reserve')!;
  for (const p of monthlyPots(h)) if (potRest(h, open, p.id) > 0) leftovers[p.id] = { action: 'save', targetId: reserve.id };
  const b = balances(h);
  return closeMonth(h, { actual: { accounts: b.accounts, cash: b.cash }, leftovers, date: dayInMonth(month, daysInMonth(month)) }, at(dayInMonth(month, daysInMonth(month))));
}

/** Plans the next month as last time; what is over goes into the reserve. */
function plan(h: Household): Household {
  const draft = draftPlan(h)!;
  const next = nextToPlan(h)!;
  for (const [name, v] of Object.entries(PLANS)) draft.plans[potId(h, name)] = euro(v);
  const urlaub = potId(h, 'Urlaub');
  const reserve = potId(h, 'Rücklage');
  // After the holiday the family saves for the next one.
  draft.rates[urlaub] = euro(URLAUB_RATE);
  draft.rates[reserve] = 0;
  const free = summarizePlan(next.available, draft).free;
  if (free < 0) {
    // A month with yearly costs: less into the holiday this time.
    draft.rates[urlaub] = Math.max(0, draft.rates[urlaub]! + free);
    const still = summarizePlan(next.available, draft).free;
    if (still < 0) draft.plans[potId(h, 'Unvorhergesehenes')]! += still;
  } else draft.rates[reserve] = free;
  return releaseMonth(h, draft, at(dayInMonth(next.month, 1)));
}

// ------------------------------------------------------------------ the year

function familySetup(): Household {
  clock = 0;
  return setupHousehold(
    {
      today: '2026-01-01',
      giving: euro(GIVING),
      givenThisMonth: true,
      fixed: [
        ...FIXED.map((f) => ({ ...f, rhythm: 'monthly' as const, paidThisMonth: false })),
        ...YEARLY.map((f) => ({ ...f, rhythm: 'yearly' as const, paidThisMonth: false })),
      ],
      pots: (Object.keys(PLANS) as PotName[]).map((name) => ({ name, plan: euro(PLANS[name]), spent: 0, ...(name === 'Unvorhergesehenes' ? { buffer: true } : {}) })),
      savings: [
        { name: 'Urlaub', kind: 'goal', saved: euro(450), target: euro(1600), targetMonth: '2026-08', rate: euro(URLAUB_RATE) },
        { name: 'Rücklage', kind: 'reserve', saved: euro(2100), rate: 0 },
      ],
      accounts: [{ name: 'Girokonto', balance: euro(6940) }],
      cash: euro(60),
    },
    at('2026-01-01'),
  );
}

const SEED = 2026;

function withEvaluations(h: Household): Household {
  h = saveEvaluation(h, { name: 'Aldi im Jahr', tags: ['Aldi'], period: { kind: 'year' } });
  h = saveEvaluation(h, { name: 'Drogerie', tags: ['Drogerie'], period: { kind: 'last12' } });
  h = saveEvaluation(h, { name: 'Geburtstage', tags: ['Geburtstag'], period: { kind: 'year' } });
  return h;
}

/** January to November closed, December as on the 10th. */
export function familyDecember10(): Household {
  const rnd = random(SEED);
  let h = familySetup();
  for (let m = 1; m <= 11; m++) {
    const month = `2026-${String(m).padStart(2, '0')}`;
    h = live(h, month, dayInMonth(month, daysInMonth(month)), rnd);
    h = close(h, month);
    h = plan(h);
  }
  h = live(h, '2026-12', '2026-12-10', rnd);
  return withEvaluations(h);
}

/** December to its end and closed: for planning January in the preview. */
export function familyDecemberClosed(): Household {
  const rnd = random(SEED);
  let h = familySetup();
  for (let m = 1; m <= 12; m++) {
    const month = `2026-${String(m).padStart(2, '0')}`;
    h = live(h, month, dayInMonth(month, daysInMonth(month)), rnd);
    h = close(h, month);
    if (m < 12) h = plan(h);
  }
  return withEvaluations(h);
}
