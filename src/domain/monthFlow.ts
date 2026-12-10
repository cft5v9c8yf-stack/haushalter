/**
 * The turn of the month: close the month (reconcile, decide on what is left),
 * then plan the next one in the fixed order — first give, then fixed costs,
 * then the pots, then put aside — and release it when nothing is left free.
 */
import { addMonths, dayInMonth, firstDay, monthDiff, type IsoDate, type MonthId } from './dates';
import {
  averages,
  balances,
  bufferPot,
  fixedDue,
  freeMoney,
  lastClosedMonth,
  monthlyPots,
  openFixedTotal,
  openGiving,
  openMonth,
  potRest,
  potsOfMonth,
  savingsBalance,
  savingsPots,
} from './ledger';
import { RuleError } from './actions';
import { newId, type Booking, type FixedItem, type Household, type Month, type Pot, type SavingsMove } from './model';
import { assertCents, sum, type Cents } from './money';

// ------------------------------------------------------------------ close

export type LeftoverChoice = { action: 'carry' } | { action: 'save'; targetId: string };

export interface CloseInput {
  /** The balances as they really are (bank statement, counted wallet). */
  actual: { account: Cents; cash: Cents };
  /** Per running pot with something left: take it along or put it aside. Missing means take along. */
  leftovers: Record<string, LeftoverChoice>;
  /** Day of the close (date of any adjustment). */
  date: IsoDate;
}

export interface ClosePreview {
  month: Month;
  /** Balances according to the app before the adjustment. */
  app: { account: Cents; cash: Cents };
  /** Actual − app, per till: negative means less money than the app shows. */
  difference: { account: Cents; cash: Cents };
  /** Rest per running pot after the adjustment. */
  rests: { pot: Pot; rest: Cents }[];
  carry: Record<string, Cents>;
  saved: { potId: string; targetId: string; amount: Cents }[];
  /** Pots over the plan: made up from what the next month has to distribute (negative). */
  covered: Record<string, Cents>;
  /** What the next month has to distribute. */
  nextAvailable: Cents;
  /** Reasons the month cannot be closed yet. */
  blockers: string[];
}

/** The adjustment bookings for a difference found when reconciling (in the pot for the unforeseen). */
function adjustmentBookings(h: Household, month: Month, input: CloseInput, now: string): Booking[] {
  const app = balances(h);
  const buffer = bufferPot(h);
  const out: Booking[] = [];
  for (const till of ['account', 'cash'] as const) {
    assertCents(input.actual[till]);
    const diff = input.actual[till] - app[till];
    if (diff === 0) continue;
    if (!buffer) throw new RuleError('Für den Ausgleich fehlt der Topf für Unvorhergesehenes.');
    out.push({
      id: newId(),
      month: month.id,
      date: input.date,
      // Less money than the app shows is an expense; more is an expense below zero (it adds to the pot).
      amount: -diff,
      kind: 'expense',
      till,
      potId: buffer.id,
      adjustment: true,
      note: till === 'account' ? 'Ausgleich Konto' : 'Ausgleich Geldbeutel',
      createdAt: now,
    });
  }
  return out;
}

/**
 * Reconciles during the month: when the wallet or the account is not what the
 * app shows, the difference is booked as an adjustment in the pot for the
 * unforeseen, as at the close.
 */
export function reconcile(h: Household, actual: { account: Cents; cash: Cents }, date: IsoDate, now: string): Household {
  const month = openMonth(h);
  if (!month) throw new RuleError('Gerade ist kein Monat offen.');
  const adjustments = adjustmentBookings(h, month, { actual, leftovers: {}, date }, now);
  return adjustments.length ? { ...h, bookings: [...h.bookings, ...adjustments] } : h;
}

/** What closing the open month with these choices would give, without changing anything. */
export function previewClose(h: Household, input: CloseInput, now = ''): ClosePreview {
  const month = openMonth(h);
  if (!month) throw new RuleError('Gerade ist kein Monat offen.');
  const app = balances(h);
  const adjusted: Household = { ...h, bookings: [...h.bookings, ...adjustmentBookings(h, month, input, now)] };
  const rests = potsOfMonth(adjusted, month).map((pot) => ({ pot, rest: potRest(adjusted, month, pot.id) }));
  const carry: Record<string, Cents> = {};
  const saved: ClosePreview['saved'] = [];
  const covered: Record<string, Cents> = {};
  for (const { pot, rest } of rests) {
    if (rest === 0) continue;
    // Over the plan: made up from the money of the next month, no debt carried along.
    if (rest < 0) {
      covered[pot.id] = rest;
      continue;
    }
    const choice = input.leftovers[pot.id];
    if (choice?.action === 'save') saved.push({ potId: pot.id, targetId: choice.targetId, amount: rest });
    else carry[pot.id] = rest;
  }
  const blockers: string[] = [];
  const openFixed = openFixedTotal(h, month);
  if (openFixed > 0) blockers.push('Bestätige zuerst die offenen festen Kosten oder nimm sie aus diesem Monat heraus.');
  if (openGiving(h, month) > 0) blockers.push('Die Spende dieses Monats ist noch nicht eingetragen.');
  for (const s of saved) {
    const target = adjusted.pots.find((p) => p.id === s.targetId);
    if (!target || target.kind === 'monthly') blockers.push('Wähle, wofür zurückgelegt wird.');
  }
  return {
    month,
    app: { account: app.account, cash: app.cash },
    difference: { account: input.actual.account - app.account, cash: input.actual.cash - app.cash },
    rests,
    carry,
    saved,
    covered,
    nextAvailable: freeMoney(adjusted, month) + sum(Object.values(covered)),
    blockers,
  };
}

/** Closes the open month: books the adjustment, puts aside or carries the rests, and locks the month. */
export function closeMonth(h: Household, input: CloseInput, now: string): Household {
  const preview = previewClose(h, input, now);
  if (preview.blockers.length > 0) throw new RuleError(preview.blockers[0]!);
  const month = preview.month;
  const adjustments = adjustmentBookings(h, month, input, now);
  const moves: SavingsMove[] = preview.saved.map((s) => ({
    id: newId(),
    potId: s.targetId,
    month: month.id,
    date: input.date,
    amount: s.amount,
    source: 'leftover',
    note: h.pots.find((p) => p.id === s.potId)?.name,
    createdAt: now,
  }));
  const closed: Month = {
    ...month,
    status: 'closed',
    closedAt: now,
    closing: {
      actual: { ...input.actual },
      carry: preview.carry,
      saved: preview.saved,
      covered: preview.covered,
      nextAvailable: preview.nextAvailable,
    },
  };
  return {
    ...h,
    months: h.months.map((m) => (m.id === month.id ? closed : m)),
    bookings: [...h.bookings, ...adjustments],
    savings: [...h.savings, ...moves],
  };
}

// ------------------------------------------------------------------ plan

export interface PlanInput {
  month: MonthId;
  giving: Cents;
  fixed: FixedItem[];
  plans: Record<string, Cents>;
  rates: Record<string, Cents>;
}

export interface PlanSummary {
  available: Cents;
  giving: Cents;
  fixed: Cents;
  pots: Cents;
  rates: Cents;
  distributed: Cents;
  /** Must be 0,00 € before the month can be released. */
  free: Cents;
}

/** The month that is next to be planned and what it has to distribute. */
export function nextToPlan(h: Household): { month: MonthId; available: Cents; carry: Record<string, Cents> } | undefined {
  if (openMonth(h)) return undefined;
  const last = lastClosedMonth(h);
  if (!last?.closing) return undefined;
  return { month: addMonths(last.id, 1), available: last.closing.nextAvailable, carry: last.closing.carry };
}

/**
 * Rates still to come until a goal's month: the money should be there when that
 * month begins, so planning January for July gives 6 (January to June). At least 1.
 */
export function monthsUntil(from: MonthId, target: MonthId): number {
  return Math.max(1, monthDiff(from, target));
}

/** What a goal needs per month from `from` on to reach its target in time, rounded up to whole euros. */
export function neededRate(h: Household, pot: Pot, from: MonthId): Cents | undefined {
  if (pot.kind !== 'goal' || pot.target === undefined || !pot.targetMonth) return undefined;
  const open = pot.target - savingsBalance(h, pot.id);
  if (open <= 0) return 0;
  return Math.ceil(open / monthsUntil(from, pot.targetMonth) / 100) * 100;
}

/** A first plan for the next month: the giving, plans and rates of the last month, the fixed costs due. */
export function draftPlan(h: Household): PlanInput | undefined {
  const next = nextToPlan(h);
  if (!next) return undefined;
  const last = lastClosedMonth(h)!;
  const plans: Record<string, Cents> = {};
  for (const pot of monthlyPots(h)) plans[pot.id] = last.plans[pot.id] ?? 0;
  const rates: Record<string, Cents> = {};
  for (const pot of savingsPots(h)) rates[pot.id] = last.rates[pot.id] ?? 0;
  return { month: next.month, giving: last.giving, fixed: fixedDue(h.fixedCosts, next.month), plans, rates };
}

export function summarizePlan(available: Cents, plan: PlanInput): PlanSummary {
  const giving = plan.giving;
  const fixed = sum(plan.fixed.map((f) => f.amount));
  const pots = sum(Object.values(plan.plans));
  const rates = sum(Object.values(plan.rates));
  const distributed = giving + fixed + pots + rates;
  return { available, giving, fixed, pots, rates, distributed, free: available - distributed };
}

/** The averages to offer when planning: from the closed months before the planned one. */
export function planAverages(h: Household, month: MonthId) {
  return averages(h, h.settings.averageMonths, month);
}

/**
 * Releases the planned month: gives first (booked on the 1st), puts the rates
 * aside, and opens the month. Only when "Noch frei" is 0,00 €.
 */
export function releaseMonth(h: Household, plan: PlanInput, now: string): Household {
  const next = nextToPlan(h);
  if (!next || next.month !== plan.month) throw new RuleError('Dieser Monat ist nicht an der Reihe.');
  const amounts = [plan.giving, ...plan.fixed.map((f) => f.amount), ...Object.values(plan.plans), ...Object.values(plan.rates)];
  for (const a of amounts) {
    assertCents(a);
    if (a < 0) throw new RuleError('Kein Betrag kann unter 0 liegen.');
  }
  const summary = summarizePlan(next.available, plan);
  if (summary.free !== 0) throw new RuleError('Erst wenn nichts mehr frei ist, kann der Monat freigegeben werden.');
  const date = firstDay(plan.month);
  const plans = Object.fromEntries(Object.entries(plan.plans).filter(([, v]) => v > 0));
  const rates = Object.fromEntries(Object.entries(plan.rates).filter(([, v]) => v > 0));
  const month: Month = {
    id: plan.month,
    status: 'open',
    giving: plan.giving,
    plans,
    carry: { ...next.carry },
    rates,
    fixed: plan.fixed.map((f) => ({ fixedCostId: f.fixedCostId, name: f.name, amount: f.amount, day: f.day })),
    start: 0,
    releasedAt: now,
  };
  const bookings: Booking[] = [];
  if (plan.giving > 0)
    bookings.push({ id: newId(), month: plan.month, date, amount: plan.giving, kind: 'expense', till: 'account', giving: true, createdAt: now });
  const moves: SavingsMove[] = Object.entries(rates).map(([potId, amount]) => ({
    id: newId(),
    potId,
    month: plan.month,
    date,
    amount,
    source: 'rate',
    createdAt: now,
  }));
  return { ...h, months: [...h.months, month], bookings: [...h.bookings, ...bookings], savings: [...h.savings, ...moves] };
}

/** The day a fixed item falls due in its month. */
export const dueDate = (month: MonthId, item: FixedItem) => dayInMonth(month, item.day);
