/**
 * The data of Haushalter. Amounts are whole cents. What can be computed is
 * never stored: the rest in a pot, the balances, the savings, the averages.
 */
import type { IsoDate, MonthId } from './dates';
import type { Cents } from './money';

/** The two tills: the bank account and the wallet. */
export type Till = 'account' | 'cash';

/** Taking cash from the account is a transfer (withdrawal), never an expense. */
export type BookingKind = 'expense' | 'income' | 'withdrawal';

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
  archived?: boolean;
  createdAt: string;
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
  /** The balances as they really were at the close. */
  actual: { account: Cents; cash: Cents };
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
}

export interface Booking {
  id: string;
  /** The household month it belongs to (the open month when it was entered). */
  month: MonthId;
  date: IsoDate;
  /** Always positive, except for a reconciliation adjustment that adds money (then negative). */
  amount: Cents;
  kind: BookingKind;
  /** Expense and income: which till. Withdrawal: always from the account into the wallet. */
  till: Till;
  /** Expense from a pot (running pot, goal or reserve). */
  potId?: string;
  /** Expense confirming a fixed cost of this month. */
  fixedCostId?: string;
  /** Expense: the giving at the start of the month. */
  giving?: boolean;
  /** Expense: the difference found when reconciling, in the pot for the unforeseen. */
  adjustment?: boolean;
  note?: string;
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
  createdAt: string;
}

export interface Settings {
  id: 'me';
  setupDone: boolean;
  /** Balances before the first booking. Set at setup so that the computed balances match what was entered. */
  opening: { account: Cents; cash: Cents };
  /** Closed months for the averages (default 3). */
  averageMonths: number;
  createdAt: string;
}

export interface Household {
  settings: Settings;
  pots: Pot[];
  fixedCosts: FixedCost[];
  months: Month[];
  bookings: Booking[];
  savings: SavingsMove[];
}

export function emptyHousehold(now: string): Household {
  return {
    settings: { id: 'me', setupDone: false, opening: { account: 0, cash: 0 }, averageMonths: 3, createdAt: now },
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
