/**
 * The cash book of one till (an account or the wallet): month by month the
 * opening balance, every entry that moved money in or out with the balance
 * after it, and the balance at the end. Read only: it is drawn from the
 * bookings, never stored.
 *
 * Bookkeeping (0.15.6): the book opens on the day the till was taken up (the
 * setup, or the day an account was added) with the balance entered then. What
 * the setup booked for the time before it (`Booking.setup`) is already in that
 * balance and is no row of its own. From there every row is a real entry, and
 * the end of each month is the opening of the next.
 */
import { addMonths, dayOfTimestamp, firstDay, monthOf, type IsoDate, type MonthId } from './dates';
import { accountLabel, activeAccounts, tillEffect } from './ledger';
import type { Booking, Household } from './model';
import { sum, type Cents } from './money';
import { bookingLabel } from './tags';

/** An account by its id, or the wallet. */
export type CashTill = { accountId: string } | 'wallet';

export interface CashRow {
  booking: Booking;
  date: IsoDate;
  /** What it was: "Aldi · Großeinkauf", "Miete", "Gehalt". */
  text: string;
  /** Where it belongs, in small type: "Lebensmittel", "feste Kosten", "zum Bargeld". */
  detail: string;
  /** Money in (+) and out (−): one of the two is 0. */
  in: Cents;
  out: Cents;
  /** The balance after this entry. */
  balance: Cents;
}

export interface CashBook {
  month: MonthId;
  /** The balance at the start of the month, or on the day the book opened. */
  opening: Cents;
  /** The day of the opening balance: the 1st, or the day the book opened. */
  openingDate: IsoDate;
  /** 'month': carried over from the month before; 'setup', 'account': the book opens in this month. */
  openingKind: 'month' | 'setup' | 'account';
  rows: CashRow[];
  /** The balance at the end of the month (or today, while it runs). */
  closing: Cents;
  totalIn: Cents;
  totalOut: Cents;
}

/** What one booking does to this till. */
export function effectOn(b: Booking, till: CashTill): Cents {
  const e = tillEffect(b);
  if (till === 'wallet') return e.cash;
  return sum(e.accounts.filter(([id]) => id === till.accountId).map(([, c]) => c));
}

const oldestFirst = (a: Booking, b: Booking) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);

function describe(h: Household, b: Booking, till: CashTill): { text: string; detail: string } {
  const several = activeAccounts(h, true).length > 1;
  const pot = h.pots.find((p) => p.id === b.potId);
  const label = bookingLabel(b);
  if (b.kind === 'withdrawal')
    return till === 'wallet'
      ? { text: 'Abgehoben', detail: several ? `von ${accountLabel(h, b.accountId)}` : 'vom Konto' }
      : { text: label || 'Abgehoben', detail: 'zum Bargeld' };
  if (b.kind === 'transfer')
    return till !== 'wallet' && till.accountId === b.toAccountId
      ? { text: label || 'Umgebucht', detail: `von ${accountLabel(h, b.accountId)}` }
      : { text: label || 'Umgebucht', detail: `auf ${accountLabel(h, b.toAccountId)}` };
  if (b.giving) return { text: label || 'Spende', detail: 'gegeben' };
  if (b.fixedCostId) return { text: label || 'Feste Ausgabe', detail: 'feste Kosten' };
  if (b.adjustment) return { text: label || 'Ausgleich', detail: pot ? `Ausgleich, ${pot.name}` : 'Ausgleich' };
  if (b.kind === 'income') return { text: label || 'Einnahme', detail: 'Einnahme' };
  if (b.kind === 'refund') return { text: label || 'Erstattung', detail: pot ? `Erstattung in ${pot.name}` : 'Erstattung' };
  const saved = pot && pot.kind !== 'monthly' ? 'aus dem Zurückgelegten' : '';
  return { text: label || pot?.name || 'Ausgabe', detail: label && pot ? (saved ? `${pot.name}, ${saved}` : pot.name) : saved };
}

/** The balance of the till before any booking. */
function startBalance(h: Household, till: CashTill): Cents {
  if (till === 'wallet') return h.settings.opening.cash;
  return h.accounts.find((a) => a.id === till.accountId)?.opening ?? 0;
}

/**
 * The day the book of a till opens and the balance it opens with: the balance
 * entered at the setup (or when the account was added), which already holds
 * what the setup booked for the time before it.
 */
export function tillOpening(h: Household, till: CashTill): { date: IsoDate; balance: Cents; kind: 'setup' | 'account' } {
  const account = till === 'wallet' ? undefined : h.accounts.find((a) => a.id === till.accountId);
  const firstMonth = [...h.months.map((m) => m.id)].sort()[0];
  const setupDay = h.settings.openedOn ?? dayOfTimestamp(h.settings.createdAt) ?? firstDay(firstMonth ?? '2000-01');
  const date = account?.openedOn ?? setupDay;
  const kind = account && account.createdAt !== h.settings.createdAt ? 'account' : 'setup';
  const before = sum(h.bookings.filter((b) => b.setup).map((b) => effectOn(b, till)));
  return { date, balance: startBalance(h, till) + before, kind };
}

export function cashBook(h: Household, till: CashTill, month: MonthId): CashBook {
  const from = firstDay(month);
  const next = firstDay(addMonths(month, 1));
  const start = tillOpening(h, till);
  const opensNow = monthOf(start.date) === month;
  const touched = h.bookings.filter((b) => !b.setup && effectOn(b, till) !== 0).sort(oldestFirst);
  // Opening month: from the opening balance, every entry to the end of the month (an older one, which the
  // rules no longer allow, is counted here so the balance still adds up). Later: what came before the 1st.
  const opening = opensNow ? start.balance : start.balance + sum(touched.filter((b) => b.date < from).map((b) => effectOn(b, till)));
  let balance = opening;
  const rows = touched
    .filter((b) => (opensNow || b.date >= from) && b.date < next)
    .map((b) => {
      const e = effectOn(b, till);
      balance += e;
      return { booking: b, date: b.date, ...describe(h, b, till), in: e > 0 ? e : 0, out: e < 0 ? -e : 0, balance };
    });
  return {
    month,
    opening,
    openingDate: opensNow ? start.date : from,
    openingKind: opensNow ? start.kind : 'month',
    rows,
    closing: balance,
    totalIn: sum(rows.map((r) => r.in)),
    totalOut: sum(rows.map((r) => r.out)),
  };
}

/** The months a cash book can show: from the month it opened up to today's. */
export function cashMonths(h: Household, till: CashTill, today: IsoDate): { first: MonthId; last: MonthId } {
  const last = monthOf(today);
  const first = monthOf(tillOpening(h, till).date);
  return { first: first < last ? first : last, last };
}
