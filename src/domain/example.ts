/**
 * The household of the concept, played through with the real rules: set up on
 * 1 October 2026, October and November closed, December under way. Used by
 * the tests (every number of the concept must come out) and by the preview of
 * the screens.
 */
import { addBooking, confirmFixed, type BookingInput } from './actions';
import { balances, fixedStatus, mainAccount, monthlyPots, openMonth, savingsPots } from './ledger';
import type { Household } from './model';
import { euro } from './money';
import { closeMonth, draftPlan, releaseMonth, type LeftoverChoice } from './monthFlow';
import { setupHousehold } from './setup';

let clock = 0;
/** A distinct moment for every change, so that the order of entry is kept. */
const at = (date: string) => `${date}T12:00:${String(clock++ % 60).padStart(2, '0')}.000Z`;

export const FIXED = [
  { name: 'Miete', amount: euro(850), day: 1 },
  { name: 'Strom und Gas', amount: euro(140), day: 3 },
  { name: 'Versicherungen', amount: euro(96), day: 5 },
  { name: 'Internet und Handy', amount: euro(64), day: 5 },
  { name: 'Vereine und Abos', amount: euro(40), day: 15 },
  { name: 'Bausparvertrag', amount: euro(60), day: 15 },
] as const;

export function potId(h: Household, name: string): string {
  const p = h.pots.find((x) => x.name === name);
  if (!p) throw new Error(`no pot ${name}`);
  return p.id;
}

function book(h: Household, input: Omit<BookingInput, 'potId'> & { pot?: string }): Household {
  const { pot, ...rest } = input;
  return addBooking(h, { ...rest, potId: pot ? potId(h, pot) : undefined }, at(input.date));
}

const spend = (h: Household, date: string, pot: string, amount: number, till: 'account' | 'cash' = 'account', tags?: string) =>
  book(h, { date, amount: euro(amount), kind: 'expense', till, pot, tags: tags?.split(', ') });

function confirm(h: Household, names: readonly string[], date: string): Household {
  const month = openMonth(h)!;
  for (const s of fixedStatus(h, month)) if (names.includes(s.item.name)) h = confirmFixed(h, s.item.fixedCostId, { date }, at(date));
  return h;
}

function closeAll(h: Household, date: string, save: Record<string, string>, actual?: { account: number; cash: number }): Household {
  const leftovers: Record<string, LeftoverChoice> = {};
  for (const [pot, target] of Object.entries(save)) leftovers[potId(h, pot)] = { action: 'save', targetId: potId(h, target) };
  const app = balances(h);
  return closeMonth(
    h,
    { actual: actual ? { accounts: { [mainAccount(h)!.id]: euro(actual.account) }, cash: euro(actual.cash) } : { accounts: app.accounts, cash: app.cash }, leftovers, date },
    at(date),
  );
}

function release(h: Household, date: string, plans: Record<string, number>, rates: Record<string, number>): Household {
  const draft = draftPlan(h)!;
  for (const [name, v] of Object.entries(plans)) draft.plans[potId(h, name)] = euro(v);
  for (const [name, v] of Object.entries(rates)) draft.rates[potId(h, name)] = euro(v);
  return releaseMonth(h, draft, at(date));
}

/** Set up on 1 October, October played through and closed. */
export function exampleOctober(): Household {
  clock = 0;
  let h = setupHousehold(
    {
      today: '2026-10-01',
      giving: euro(300),
      givenThisMonth: true,
      fixed: [
        ...FIXED.map((f) => ({ ...f, rhythm: 'monthly' as const, paidThisMonth: false })),
        { name: 'Kfz-Versicherung', amount: euro(412), day: 2, rhythm: 'yearly' as const, month: 1, paidThisMonth: false },
      ],
      pots: [
        { name: 'Lebensmittel', plan: euro(900), spent: 0 },
        { name: 'Tanken', plan: euro(280), spent: 0 },
        { name: 'Haushalt', plan: euro(150), spent: 0 },
        { name: 'Unvorhergesehenes', plan: euro(140), spent: 0, buffer: true },
      ],
      savings: [
        { name: 'Urlaub', kind: 'goal', saved: euro(300), target: euro(1500), targetMonth: '2027-07', rate: euro(150) },
        { name: 'Rücklage', kind: 'reserve', saved: euro(16), rate: 0 },
      ],
      accounts: [{ name: 'Girokonto', balance: euro(2986) }],
      cash: euro(50),
    },
    at('2026-10-01'),
  );
  h = confirm(h, FIXED.map((f) => f.name), '2026-10-15');
  h = spend(h, '2026-10-20', 'Lebensmittel', 862);
  h = spend(h, '2026-10-20', 'Tanken', 251);
  h = spend(h, '2026-10-20', 'Haushalt', 104);
  h = spend(h, '2026-10-20', 'Unvorhergesehenes', 60);
  h = book(h, { date: '2026-10-30', amount: euro(3170), kind: 'income', till: 'account', note: 'Gehalt' });
  return closeAll(h, '2026-10-31', { Lebensmittel: 'Rücklage', Tanken: 'Rücklage', Haushalt: 'Rücklage', Unvorhergesehenes: 'Rücklage' });
}

/** November planned, played through and closed (Lebensmittel 15 € over the plan). */
export function exampleNovember(): Household {
  let h = release(exampleOctober(), '2026-10-31', { Lebensmittel: 900, Tanken: 280, Haushalt: 150, Unvorhergesehenes: 140 }, { Urlaub: 150, Rücklage: 0 });
  h = confirm(h, FIXED.map((f) => f.name), '2026-11-15');
  h = spend(h, '2026-11-20', 'Lebensmittel', 915);
  h = spend(h, '2026-11-20', 'Tanken', 268);
  h = spend(h, '2026-11-20', 'Haushalt', 131);
  h = book(h, { date: '2026-11-30', amount: euro(3185), kind: 'income', till: 'account', note: 'Gehalt' });
  return closeAll(h, '2026-11-30', { Tanken: 'Rücklage', Haushalt: 'Rücklage', Unvorhergesehenes: 'Rücklage' });
}

/** December as it stands on Thursday, 10 December 2026. */
export function exampleDecember10(): Household {
  let h = release(exampleNovember(), '2026-11-30', { Lebensmittel: 900, Tanken: 280, Haushalt: 150, Unvorhergesehenes: 140 }, { Urlaub: 150, Rücklage: 0 });
  h = confirm(h, ['Miete', 'Strom und Gas', 'Versicherungen', 'Internet und Handy'], '2026-12-05');
  h = book(h, { date: '2026-12-03', amount: euro(200), kind: 'withdrawal', till: 'account' });
  h = spend(h, '2026-12-05', 'Lebensmittel', 112.4, 'account', 'Rewe');
  h = spend(h, '2026-12-07', 'Lebensmittel', 349.6, 'account', 'Aldi, Großeinkauf');
  h = spend(h, '2026-12-08', 'Lebensmittel', 49.5, 'cash', 'Aldi');
  h = spend(h, '2026-12-04', 'Lebensmittel', 76.7, 'cash', 'Bäcker, Wochenmarkt');
  h = spend(h, '2026-12-02', 'Tanken', 120.4, 'account', 'Shell');
  h = spend(h, '2026-12-09', 'Tanken', 43.6, 'cash', 'Aral');
  h = spend(h, '2026-12-06', 'Haushalt', 37, 'account', 'Drogerie');
  h = spend(h, '2026-12-08', 'Haushalt', 10, 'cash', 'Kerzen');
  h = spend(h, '2026-12-10', 'Lebensmittel', 23.8, 'cash', 'Wochenmarkt');
  return h;
}

/** December to its end: the two direct debits of the 15th, more spending, the salary on the 30th. */
export function exampleDecemberEnd(): Household {
  let h = exampleDecember10();
  h = confirm(h, ['Vereine und Abos', 'Bausparvertrag'], '2026-12-15');
  h = spend(h, '2026-12-18', 'Lebensmittel', 260, 'account');
  h = spend(h, '2026-12-22', 'Lebensmittel', 16, 'cash');
  h = spend(h, '2026-12-19', 'Tanken', 78, 'account');
  h = spend(h, '2026-12-20', 'Haushalt', 52.1, 'account');
  h = spend(h, '2026-12-21', 'Haushalt', 9.9, 'cash');
  h = spend(h, '2026-12-23', 'Unvorhergesehenes', 45.5, 'account', 'Reparatur');
  h = book(h, { date: '2026-12-30', amount: euro(3512), kind: 'income', till: 'account', note: 'Gehalt' });
  return h;
}

/** December closed: the bank shows 4.651,50 €, Haushalt's rest goes to Urlaub. */
export function exampleDecemberClosed(): Household {
  return closeAll(exampleDecemberEnd(), '2026-12-31', { Haushalt: 'Urlaub' }, { account: 4651.5, cash: 20.5 });
}

/** January planned and released. */
export function exampleJanuary(): Household {
  return release(exampleDecemberClosed(), '2026-12-31', { Lebensmittel: 890, Tanken: 300, Haushalt: 120, Unvorhergesehenes: 90 }, { Urlaub: 150, Rücklage: 0 });
}

export const examplePots = (h: Household) => ({ running: monthlyPots(h), saving: savingsPots(h) });
