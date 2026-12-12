/**
 * The rules of the household, as pure functions over the data. Everything here
 * is computed, nothing stored: the balances, the rest in each pot, the savings,
 * what is still open and what is free.
 *
 * The check sum (Prüfsumme) holds at every moment of an open month:
 *   accounts + wallet = saved (goals and reserve) + rests in the pots
 *                      + open fixed costs + giving not yet given + free money
 * "Free money" is what has come in this month and is not yet distributed
 * (income, a fixed cost that fell away or cost less). In a planned month it
 * starts at 0. Both sides are computed independently, so the check finds a
 * mistake instead of hiding it.
 */
import { addMonths, daysLeftInMonth, type IsoDate, type MonthId } from './dates';
import type { Account, Balances, Booking, FixedCost, ExpectedIncome, FixedItem, Household, Loan, Month, Pot } from './model';
import { sum, type Cents } from './money';

// ------------------------------------------------------------------ months

export function openMonth(h: Household): Month | undefined {
  return h.months.find((m) => m.status === 'open');
}

export function closedMonths(h: Household): Month[] {
  return h.months.filter((m) => m.status === 'closed').sort((a, b) => a.id.localeCompare(b.id));
}

export function lastClosedMonth(h: Household): Month | undefined {
  return closedMonths(h).at(-1);
}

export function findMonth(h: Household, id: MonthId): Month | undefined {
  return h.months.find((m) => m.id === id);
}

// ------------------------------------------------------------------ pots

export const byOrder = <T extends { order: number; name: string }>(a: T, b: T) => a.order - b.order || a.name.localeCompare(b.name, 'de');

export function potById(h: Household, id: string): Pot | undefined {
  return h.pots.find((p) => p.id === id);
}

/** The running pots, in their order (archived ones only with `withArchived`). */
export function monthlyPots(h: Household, withArchived = false): Pot[] {
  return h.pots.filter((p) => p.kind === 'monthly' && (withArchived || !p.archived)).sort(byOrder);
}

/** Goals and the reserve, in their order. */
export function savingsPots(h: Household, withArchived = false): Pot[] {
  return h.pots.filter((p) => p.kind !== 'monthly' && (withArchived || !p.archived)).sort(byOrder);
}

/** The savings goals in their order (without the reserve). */
export function goalPots(h: Household): Pot[] {
  return savingsPots(h).filter((p) => p.kind === 'goal');
}

export function bufferPot(h: Household): Pot | undefined {
  return monthlyPots(h).find((p) => p.buffer) ?? monthlyPots(h, true).find((p) => p.buffer);
}

/** The running pots of a month: those planned or carried, those spent from, and all active ones. */
export function potsOfMonth(h: Household, month: Month): Pot[] {
  const ids = new Set<string>([...Object.keys(month.plans), ...Object.keys(month.carry)]);
  for (const b of h.bookings) if (b.month === month.id && (b.kind === 'expense' || b.kind === 'refund') && b.potId) ids.add(b.potId);
  return h.pots
    .filter((p) => p.kind === 'monthly' && (ids.has(p.id) || (!p.archived && month.status === 'open')))
    .sort(byOrder);
}

// ------------------------------------------------------------------ bookings

export function bookingsOfMonth(h: Household, month: MonthId): Booking[] {
  return h.bookings.filter((b) => b.month === month);
}

/** Newest first: by date, then by the moment of entry. */
export function newestFirst(a: Booking, b: Booking): number {
  return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
}

/** Effect of one booking: on its account (or accounts, for a transfer) and on the wallet. */
export function tillEffect(b: Booking): { accounts: [string, Cents][]; cash: Cents } {
  const acc = b.accountId ?? '';
  switch (b.kind) {
    case 'income':
    case 'refund':
      return b.till === 'account' ? { accounts: [[acc, b.amount]], cash: 0 } : { accounts: [], cash: b.amount };
    case 'expense':
      return b.till === 'account' ? { accounts: [[acc, -b.amount]], cash: 0 } : { accounts: [], cash: -b.amount };
    case 'withdrawal':
      // From an account into the wallet: the sum of both stays the same.
      return { accounts: [[acc, -b.amount]], cash: b.amount };
    case 'transfer':
      // From one account to another: the sum stays the same.
      return { accounts: [[acc, -b.amount], [b.toAccountId ?? '', b.amount]], cash: 0 };
  }
}

export interface BalanceSheet extends Balances {
  /** All accounts together. */
  account: Cents;
  /** Accounts and wallet together. */
  total: Cents;
}

export function balances(h: Household): BalanceSheet {
  const accounts: Record<string, Cents> = {};
  for (const a of h.accounts) accounts[a.id] = a.opening;
  let cash = h.settings.opening.cash;
  for (const b of h.bookings) {
    const e = tillEffect(b);
    for (const [id, amount] of e.accounts) accounts[id] = (accounts[id] ?? 0) + amount;
    cash += e.cash;
  }
  const account = sum(Object.values(accounts));
  return { accounts, cash, account, total: account + cash };
}

// ------------------------------------------------------------------ accounts

/** The accounts in use, in their order (archived ones only with `withArchived`). */
export function activeAccounts(h: Household, withArchived = false): Account[] {
  return h.accounts.filter((a) => withArchived || !a.archived).sort(byOrder);
}

/** The main account: the first in order. Giving and fixed costs go from it unless said otherwise. */
export function mainAccount(h: Household): Account | undefined {
  return activeAccounts(h)[0] ?? activeAccounts(h, true)[0];
}

export function accountById(h: Household, id: string | undefined): Account | undefined {
  return id ? h.accounts.find((a) => a.id === id) : undefined;
}

/** With one account it is just "Konto"; with several, each by its name. */
export function accountLabel(h: Household, id: string | undefined): string {
  if (activeAccounts(h, true).length <= 1) return 'Konto';
  return accountById(h, id)?.name ?? 'Konto';
}

/** The account a fixed cost goes from. */
export function fixedAccountId(h: Household, fixedCostId: string): string | undefined {
  const f = h.fixedCosts.find((x) => x.id === fixedCostId);
  const chosen = accountById(h, f?.accountId);
  return chosen && !chosen.archived ? chosen.id : mainAccount(h)?.id;
}

// ------------------------------------------------------------------ pots: spent and rest

/** What a booking takes out of its pot: an expense its amount, a refund gives it back. */
export function potOutflow(b: Booking): Cents {
  return b.kind === 'expense' ? b.amount : b.kind === 'refund' ? -b.amount : 0;
}

/** What went out of a pot in a month, less refunds (an adjustment that adds money counts negative). */
export function potSpent(h: Household, month: MonthId, potId: string): Cents {
  return sum(h.bookings.filter((b) => b.month === month && b.potId === potId).map(potOutflow));
}

/** Rest in a running pot: plan + carried in − spent in the month. Always computed, never stored. */
export function potRest(h: Household, month: Month, potId: string): Cents {
  return (month.plans[potId] ?? 0) + (month.carry[potId] ?? 0) - potSpent(h, month.id, potId);
}

/** What the pot holds this month in all: plan and what was carried in. */
export function potBudget(month: Month, potId: string): Cents {
  return (month.plans[potId] ?? 0) + (month.carry[potId] ?? 0);
}

export function restsTotal(h: Household, month: Month): Cents {
  return sum(potsOfMonth(h, month).map((p) => potRest(h, month, p.id)));
}

// ------------------------------------------------------------------ savings

/** A goal or the reserve: everything put aside, less what was spent from it. */
export function savingsBalance(h: Household, potId: string): Cents {
  const moved = sum(h.savings.filter((s) => s.potId === potId).map((s) => s.amount));
  const spent = sum(h.bookings.filter((b) => b.potId === potId).map(potOutflow));
  return moved - spent;
}

/** All that is put aside: goals and reserve together. */
export function savedTotal(h: Household): Cents {
  return sum(h.pots.filter((p) => p.kind !== 'monthly').map((p) => savingsBalance(h, p.id)));
}

// ------------------------------------------------------------------ fixed costs

/** The fixed costs due in a month: every monthly one, and the yearly ones of that month. */
export function fixedDue(fixedCosts: readonly FixedCost[], month: MonthId): FixedItem[] {
  const m = Number(month.slice(5, 7));
  return fixedCosts
    .filter((f) => !f.archived && (f.rhythm === 'monthly' || f.month === m))
    // A loan's rate falls due from its first month to its last.
    .filter((f) => !f.loan || (month >= f.loan.start && (!f.loan.end || month <= f.loan.end)))
    .sort((a, b) => a.day - b.day || a.order - b.order)
    .map((f) => ({ fixedCostId: f.id, name: f.name, amount: f.amount, day: f.day }));
}

export type FixedState = 'paid' | 'open' | 'dropped';

export interface FixedStatus {
  item: FixedItem;
  state: FixedState;
  /** Paid: what was actually debited. */
  paid: Cents;
  booking?: Booking;
}

export function fixedStatus(h: Household, month: Month): FixedStatus[] {
  return month.fixed.map((item) => {
    const bookings = h.bookings.filter((b) => b.kind === 'expense' && b.month === month.id && b.fixedCostId === item.fixedCostId);
    if (bookings.length > 0) return { item, state: 'paid' as const, paid: sum(bookings.map((b) => b.amount)), booking: bookings[0] };
    if (item.dropped) return { item, state: 'dropped' as const, paid: 0 };
    return { item, state: 'open' as const, paid: 0 };
  });
}

export function openFixedTotal(h: Household, month: Month): Cents {
  return sum(fixedStatus(h, month).filter((s) => s.state === 'open').map((s) => s.item.amount));
}

// ------------------------------------------------------------------ giving

export function givingBookings(h: Household, month: MonthId): Booking[] {
  return h.bookings.filter((b) => b.kind === 'expense' && b.month === month && b.giving);
}

export function givingStatus(h: Household, month: Month): { given: boolean; amount: Cents; booking?: Booking } {
  const bookings = givingBookings(h, month.id);
  if (bookings.length === 0) return { given: month.giving === 0, amount: month.giving };
  return { given: true, amount: sum(bookings.map((b) => b.amount)), booking: bookings[0] };
}

export function openGiving(h: Household, month: Month): Cents {
  return givingBookings(h, month.id).length === 0 ? month.giving : 0;
}

// ------------------------------------------------------------------ free money

/**
 * Money of the month not distributed: the remainder at the start (0 in a
 * planned month), income, what a fixed cost or the giving left over, less
 * what was put aside from it.
 */
// ------------------------------------------------------------------ expected income

export interface ExpectedStatus {
  item: ExpectedIncome;
  state: 'open' | 'received' | 'dropped';
  /** Received: what really came in. */
  received: Cents;
  booking?: Booking;
}

export function expectedStatus(h: Household, month: Month): ExpectedStatus[] {
  return (month.expected ?? []).map((item) => {
    const booking = h.bookings.find((b) => b.kind === 'income' && b.month === month.id && b.expectedId === item.id);
    if (booking) return { item, state: 'received', received: booking.amount, booking };
    return { item, state: item.dropped ? 'dropped' : 'open', received: 0 };
  });
}

/** Planned with, not yet come in. */
export function openExpectedTotal(h: Household, month: Month): Cents {
  return sum(expectedStatus(h, month).filter((s) => s.state === 'open').map((s) => s.item.amount));
}

export function freeMoney(h: Household, month: Month): Cents {
  const income = sum(h.bookings.filter((b) => b.kind === 'income' && b.month === month.id).map((b) => b.amount));
  const putAside = sum(h.savings.filter((s) => s.source === 'free' && s.month === month.id).map((s) => s.amount));
  const fixedLeft = sum(
    fixedStatus(h, month)
      .filter((s) => s.state !== 'open')
      .map((s) => s.item.amount - s.paid),
  );
  const g = givingBookings(h, month.id);
  const givingLeft = g.length === 0 ? 0 : month.giving - sum(g.map((b) => b.amount));
  // An expected income was distributed already: when it comes in (or is dropped), only the difference is free.
  const settled = sum(
    expectedStatus(h, month)
      .filter((s) => s.state !== 'open')
      .map((s) => s.item.amount),
  );
  return month.start + income - putAside + fixedLeft + givingLeft - settled;
}

// ------------------------------------------------------------------ check sum

export interface Checksum {
  account: Cents;
  cash: Cents;
  /** Account and wallet together. */
  holdings: Cents;
  /** Income planned with that has not come in yet: belongs to what is there. */
  expected: Cents;
  saved: Cents;
  rests: Cents;
  openFixed: Cents;
  openGiving: Cents;
  free: Cents;
  /** Carried into the next month (only between the close and the next plan). */
  carried: Cents;
  /** Everything accounted for. */
  allocated: Cents;
  /** holdings + expected − allocated: 0 when everything adds up. */
  diff: Cents;
}

export function checksum(h: Household): Checksum {
  const { account, cash, total } = balances(h);
  const saved = savedTotal(h);
  const month = openMonth(h);
  let rests = 0;
  let openFixed = 0;
  let open = 0;
  let free = 0;
  let carried = 0;
  let expected = 0;
  if (month) {
    expected = openExpectedTotal(h, month);
    rests = restsTotal(h, month);
    openFixed = openFixedTotal(h, month);
    open = openGiving(h, month);
    free = freeMoney(h, month);
  } else {
    // Between the close and the next plan: what was carried and what is to be distributed.
    const last = lastClosedMonth(h);
    if (last?.closing) {
      carried = sum(Object.values(last.closing.carry));
      free = last.closing.nextAvailable;
    }
  }
  const allocated = saved + rests + openFixed + open + free + carried;
  return { account, cash, holdings: total, expected, saved, rests, openFixed, openGiving: open, free, carried, allocated, diff: total + expected - allocated };
}

// ------------------------------------------------------------------ week

/**
 * What a pot allows per week: rest ÷ days left in the month (today included) × 7,
 * rounded to whole euros. Shown with "≈". Nothing when the pot is empty or over.
 */
export function perWeek(rest: Cents, today: IsoDate): Cents {
  if (rest <= 0) return 0;
  const days = daysLeftInMonth(today);
  // In the last week of the month the whole rest is for this week, never more (0.15.4).
  if (days <= 7) return rest;
  return Math.round((rest / days) * 7 / 100) * 100;
}

// ------------------------------------------------------------------ averages

/**
 * Average spent per pot, only from closed months: the last `count` closed
 * months (before `before`, if given). Rounded to the cent.
 */
export function averages(
  h: Household,
  count = h.settings.averageMonths,
  before?: MonthId,
): { months: MonthId[]; byPot: Record<string, Cents> } {
  const months = closedMonths(h)
    .filter((m) => !before || m.id < before)
    .slice(-count)
    .map((m) => m.id);
  const byPot: Record<string, Cents> = {};
  if (months.length === 0) return { months, byPot };
  for (const pot of h.pots.filter((p) => p.kind === 'monthly')) {
    const total = sum(months.map((m) => potSpent(h, m, pot.id)));
    byPot[pot.id] = Math.round(total / months.length);
  }
  return { months, byPot };
}

/** Given in a calendar year: the giving bookings by date. */
export function givenInYear(h: Household, year: number): Booking[] {
  return h.bookings
    .filter((b) => b.kind === 'expense' && b.giving && b.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ------------------------------------------------------------------ loans

export interface LoanStatus {
  fixedCost: FixedCost;
  loan: Loan;
  repaid: Cents;
  open: Cents;
  /** Rates confirmed in the app. */
  rates: number;
  /** The last rate: as given, or reckoned from what is open and the rate (without interest). */
  end?: MonthId;
  /** True when `end` is reckoned, not given. */
  endReckoned: boolean;
}

/** Repaid and open of a loan: what was repaid before, plus every confirmed rate. */
export function loanStatus(h: Household, f: FixedCost, from?: MonthId): LoanStatus | undefined {
  const loan = f.loan;
  if (!loan) return undefined;
  const paid = h.bookings.filter((b) => b.kind === 'expense' && b.fixedCostId === f.id);
  const repaid = Math.max(0, Math.min(loan.total, loan.repaidBefore + (loan.correction ?? 0) + sum(paid.map((b) => b.amount))));
  const open = Math.max(0, loan.total - repaid);
  let end = loan.end;
  let endReckoned = false;
  if (!end && open > 0 && f.amount > 0) {
    const count = Math.ceil(open / f.amount);
    const step = f.rhythm === 'yearly' ? 12 : 1;
    let first = from && from > loan.start ? from : loan.start;
    // This month's rate already confirmed: the next one is the first still to come.
    if (paid.some((b) => b.month === first)) first = addMonths(first, step);
    end = addMonths(first, (count - 1) * step);
    endReckoned = true;
  }
  return { fixedCost: f, loan, repaid, open, rates: paid.length, end, endReckoned };
}

/** The loans still kept, in the order of the fixed costs. */
export function loans(h: Household, from?: MonthId): LoanStatus[] {
  return h.fixedCosts
    .filter((f) => f.loan && !f.archived)
    .sort((a, b) => a.order - b.order)
    .map((f) => loanStatus(h, f, from)!);
}
