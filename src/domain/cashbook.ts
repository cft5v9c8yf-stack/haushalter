/**
 * The cash book of one till (an account or the wallet): month by month the
 * opening balance, every entry that moved money in or out with the balance
 * after it, and the balance at the end. Read only: it is drawn from the
 * bookings, never stored.
 */
import { addMonths, firstDay, monthOf, type IsoDate, type MonthId } from './dates';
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
  /** Where it belongs, in small type: "Lebensmittel", "feste Kosten", "in den Geldbeutel". */
  detail: string;
  /** Money in (+) and out (−): one of the two is 0. */
  in: Cents;
  out: Cents;
  /** The balance after this entry. */
  balance: Cents;
}

export interface CashBook {
  month: MonthId;
  /** The balance at the start of the month. */
  opening: Cents;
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
      : { text: label || 'Abgehoben', detail: 'in den Geldbeutel' };
  if (b.kind === 'transfer')
    return till !== 'wallet' && till.accountId === b.toAccountId
      ? { text: label || 'Umgebucht', detail: `von ${accountLabel(h, b.accountId)}` }
      : { text: label || 'Umgebucht', detail: `auf ${accountLabel(h, b.toAccountId)}` };
  if (b.giving) return { text: label || 'Spende', detail: 'gegeben' };
  if (b.fixedCostId) return { text: label || 'Feste Ausgabe', detail: 'feste Kosten' };
  if (b.adjustment) return { text: label || 'Ausgleich', detail: pot ? `Ausgleich, ${pot.name}` : 'Ausgleich' };
  if (b.kind === 'income') return { text: label || 'Einnahme', detail: 'Einnahme' };
  if (b.kind === 'refund') return { text: label || 'Erstattung', detail: pot ? `Erstattung in ${pot.name}` : 'Erstattung' };
  return { text: label || pot?.name || 'Ausgabe', detail: label && pot ? pot.name : '' };
}

/** The balance of the till before any booking. */
function startBalance(h: Household, till: CashTill): Cents {
  if (till === 'wallet') return h.settings.opening.cash;
  return h.accounts.find((a) => a.id === till.accountId)?.opening ?? 0;
}

export function cashBook(h: Household, till: CashTill, month: MonthId): CashBook {
  const from = firstDay(month);
  const next = firstDay(addMonths(month, 1));
  const touched = h.bookings.filter((b) => effectOn(b, till) !== 0).sort(oldestFirst);
  const opening = startBalance(h, till) + sum(touched.filter((b) => b.date < from).map((b) => effectOn(b, till)));
  let balance = opening;
  const rows = touched
    .filter((b) => b.date >= from && b.date < next)
    .map((b) => {
      const e = effectOn(b, till);
      balance += e;
      return { booking: b, date: b.date, ...describe(h, b, till), in: e > 0 ? e : 0, out: e < 0 ? -e : 0, balance };
    });
  return {
    month,
    opening,
    rows,
    closing: balance,
    totalIn: sum(rows.map((r) => r.in)),
    totalOut: sum(rows.map((r) => r.out)),
  };
}

/** The months a cash book can show: from the first month of the household (or entry) up to today's. */
export function cashMonths(h: Household, today: IsoDate): { first: MonthId; last: MonthId } {
  const last = monthOf(today);
  const seen = [...h.months.map((m) => m.id), ...h.bookings.map((b) => monthOf(b.date))].filter((m) => m <= last).sort();
  return { first: seen[0] ?? last, last };
}
