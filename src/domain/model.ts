/**
 * The data of Haushalter. Amounts are whole cents. What can be computed is
 * never stored: the rest in a pot, the balances, the savings, the averages.
 */
import type { IsoDate, MonthId } from './dates';
import type { Cents } from './money';

/** The two kinds of till: a bank account (one of the accounts) and the wallet. */
export type Till = 'account' | 'cash';

/**
 * Taking cash from an account is a withdrawal, moving money between two
 * accounts a transfer; neither is an expense. A refund is money that comes
 * back for something bought: it goes into the till and back into the pot it
 * was spent from, not into "noch nicht verteilt".
 */
export type BookingKind = 'expense' | 'income' | 'refund' | 'withdrawal' | 'transfer';

/** A bank account (Girokonto). The first by order is the main account: giving and fixed costs go from it unless said otherwise. */
export interface Account {
  id: string;
  name: string;
  order: number;
  /** Balance before the first booking (set at setup, or when the account is added). */
  opening: Cents;
  /** The day it was taken up, at the setup or later: its cash book opens on it (0.15.6). */
  openedOn?: IsoDate;
  /** No longer used; only with a balance of 0. Its history stays. */
  archived?: boolean;
  createdAt: string;
}

/** A running pot of the month, a savings goal, or the reserve. */
export type PotKind = 'monthly' | 'goal' | 'reserve';

export interface Pot {
  id: string;
  name: string;
  order: number;
  kind: PotKind;
  /** Savings goal: the amount to reach. */
  target?: Cents;
  /** Savings goal: the month at whose start it should be reached ("bis Juli": rates up to June). */
  targetMonth?: MonthId;
  /** The pot for the unforeseen: reconciliation differences are booked here; the week leaves it aside as reserve. */
  buffer?: boolean;
  /** No longer planned or offered; its history stays. */
  archived?: boolean;
  /** Running pot or savings goal: not pinned to Heute (shown under "Alle Töpfe" only). */
  unpinned?: boolean;
  /** Running pot or savings goal: its tile on Heute takes two places in the grid. */
  wide?: boolean;
  createdAt: string;
}

export type Rhythm = 'monthly' | 'yearly';

/** A fixed cost as a template: every month (or every year in one month) it becomes an open item. */
export interface FixedCost {
  id: string;
  name: string;
  amount: Cents;
  /** Day of the month it is debited (1–31; a short month takes its last day). */
  day: number;
  rhythm: Rhythm;
  /** Yearly: the month (1–12). */
  month?: number;
  order: number;
  /** The account it is debited from; missing means the main account. */
  accountId?: string;
  /** A loan or instalment plan: the fixed cost is its rate (0.7.0). */
  loan?: Loan;
  /** Held at the top of its list on "Feste Kosten" (0.14.0). */
  pinned?: boolean;
  archived?: boolean;
  createdAt: string;
}

/**
 * A loan or an instalment plan behind a fixed cost. Repaid is what was repaid
 * before the app plus every confirmed rate; open is the rest. With interest a
 * rate is not all repayment: then the open debt is set from the bank statement
 * now and then, which sets `correction`.
 */
export interface Loan {
  /** The amount borrowed, or the debt when the plan began. */
  total: Cents;
  /** Repaid before the rates in the app. */
  repaidBefore: Cents;
  /** Month of the first rate: due from then. */
  start: MonthId;
  /** Month of the last rate, if known: not due after it. */
  end?: MonthId;
  /** Interest rate in percent; only information. */
  interest?: number;
  /** Set from the bank statement: the part of the rates that was not repayment (negative), or more repaid (positive). */
  correction?: Cents;
}

/** A fixed cost as planned for one month (a copy, so later changes to the template leave the month as it was). */
export interface FixedItem {
  fixedCostId: string;
  name: string;
  amount: Cents;
  day: number;
  /** Did not fall due this month: its money is free again. */
  dropped?: boolean;
}

export interface Closing {
  /** The balances as they really were at the close: per account, and the wallet. */
  actual: Balances;
  /** Rests taken into the next month, per pot. */
  carry: Record<string, Cents>;
  /** Rests put aside, each into a goal or the reserve. */
  saved: { potId: string; targetId: string; amount: Cents }[];
  /** Pots over the plan, made up from what the next month has to distribute (negative amounts). */
  covered: Record<string, Cents>;
  /** What the next month has to distribute. */
  nextAvailable: Cents;
}

export interface Month {
  /** "2026-12". */
  id: MonthId;
  /** A closed month is locked: later corrections go into the next month as an adjustment. */
  status: 'open' | 'closed';
  /** Given first, at the start of the month. */
  giving: Cents;
  /** Plan per running pot. */
  plans: Record<string, Cents>;
  /** Rests carried in from the month before, per running pot. */
  carry: Record<string, Cents>;
  /** Rates put aside this month, per goal or reserve. */
  rates: Record<string, Cents>;
  fixed: FixedItem[];
  /** Not distributed at the start: 0 for a planned month, the remainder for the first month after setup. */
  start: Cents;
  releasedAt: string;
  closedAt?: string;
  closing?: Closing;
  /** "Wofür ich danke", written when the next month was planned (0.6.0). Only on the device. */
  thanks?: string;
  /** Income planned before it came in, such as the salary at the end of the month (0.8.0). */
  expected?: ExpectedIncome[];
}

/**
 * An income the month was planned with before it came in. It is received when
 * an income booking names it (`expectedId`); a difference goes to "noch nicht
 * verteilt". One that does not come is dropped before the close.
 */
export interface ExpectedIncome {
  id: string;
  note: string;
  amount: Cents;
  dropped?: boolean;
}

export interface Booking {
  id: string;
  /** The household month it belongs to (the open month when it was entered). */
  month: MonthId;
  date: IsoDate;
  /** Always positive, except for a reconciliation adjustment that adds money (then negative). */
  amount: Cents;
  kind: BookingKind;
  /** Expense and income: which till. Withdrawal and transfer: always 'account'. */
  till: Till;
  /** Income: the expected income this booking brings in (0.8.0). */
  expectedId?: string;
  /** Till 'account', withdrawal and transfer: the account (for a transfer, where the money comes from). */
  accountId?: string;
  /** Transfer: the account the money goes to. */
  toAccountId?: string;
  /** Expense from a pot (running pot, goal or reserve). */
  potId?: string;
  /** Expense confirming a fixed cost of this month. */
  fixedCostId?: string;
  /** Expense: the giving at the start of the month. */
  giving?: boolean;
  /** Expense: the difference found when reconciling, in the pot for the unforeseen. */
  adjustment?: boolean;
  /** Expense and refund from a pot: what it was for, as tags ("Aldi", "Geburtstag"; 0.12.0). */
  tags?: string[];
  /** Income, withdrawal, transfer: a note. Fixed costs, giving, adjustment: the name the app gives it. */
  note?: string;
  /**
   * Booked by the setup for what happened before it (giving, debits, what the
   * pots had spent). The balances entered at the setup already contain it, so
   * the cash book opens after it (0.15.6).
   */
  setup?: true;
  createdAt: string;
}

export type SavingsSource = 'start' | 'rate' | 'leftover' | 'free';

/** Money put aside into a goal or the reserve (or, negative, taken back out to be distributed). */
export interface SavingsMove {
  id: string;
  potId: string;
  month: MonthId;
  date: IsoDate;
  amount: Cents;
  /** start: saved before the app; rate: from the month's plan; leftover: a rest at the close; free: from money not yet distributed. */
  source: SavingsSource;
  note?: string;
  /**
   * Put aside during the month out of a running pot's plan (0.15.4): that plan
   * was made smaller and the rate larger for this month only; the next plan
   * starts from the plan and rate as released.
   */
  fromPotId?: string;
  createdAt: string;
}

export interface Settings {
  id: 'me';
  setupDone: boolean;
  /** The wallet before the first booking (the accounts keep their own opening). */
  opening: { cash: Cents };
  /** The day of the setup: the cash books open on it with the balances entered (0.15.6). */
  openedOn?: IsoDate;
  /** Closed months for the averages (default 3). */
  averageMonths: number;
  /** Evaluations of tags, saved under a name (0.12.0). */
  evaluations?: Evaluation[];
  createdAt: string;
}

/** The period of an evaluation, counted from today, so a saved one stays current; or two fixed days. */
export type EvaluationPeriod =
  | { kind: 'month' | 'lastMonth' | 'last3' | 'year' | 'lastYear' | 'last12' }
  | { kind: 'range'; from: IsoDate; to: IsoDate };

/** What was spent on certain tags in a period (0.12.0). */
export interface Evaluation {
  id: string;
  name: string;
  tags: string[];
  /** With several tags: only entries that carry all of them (otherwise any of them). */
  all?: boolean;
  period: EvaluationPeriod;
}

/** What is in each account and in the wallet. */
export interface Balances {
  accounts: Record<string, Cents>;
  cash: Cents;
}

export interface Household {
  settings: Settings;
  accounts: Account[];
  pots: Pot[];
  fixedCosts: FixedCost[];
  months: Month[];
  bookings: Booking[];
  savings: SavingsMove[];
}

export function emptyHousehold(now: string): Household {
  return {
    settings: { id: 'me', setupDone: false, opening: { cash: 0 }, averageMonths: 3, createdAt: now },
    accounts: [],
    pots: [],
    fixedCosts: [],
    months: [],
    bookings: [],
    savings: [],
  };
}

export function newId(): string {
  return crypto.randomUUID();
}
