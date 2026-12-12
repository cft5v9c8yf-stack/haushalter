/**
 * The turn of the month: close the month (reconcile, decide on what is left),
 * then plan the next one in the fixed order — first give, then fixed costs,
 * then the pots, then put aside — and release it when nothing is left free.
 */
import { addDays, addMonths, dayInMonth, firstDay, formatDayMonth, lastDay, monthDiff, type IsoDate, type MonthId } from './dates';
import {
  activeAccounts,
  averages,
  balances,
  mainAccount,
  bufferPot,
  expectedStatus,
  fixedDue,
  freeMoney,
  givingBookings,
  lastClosedMonth,
  loanStatus,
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
import { newId, type Balances, type Booking, type FixedItem, type Household, type Month, type Pot, type SavingsMove } from './model';
import { assertCents, sum, type Cents } from './money';

// ------------------------------------------------------------------ close

export type LeftoverChoice = { action: 'carry' } | { action: 'save'; targetId: string };

export interface CloseInput {
  /** The balances as they really are (bank statements, counted wallet). An account left out counts as it is in the app. */
  actual: Balances;
  /** Per running pot with something left: take it along or put it aside. Missing means take along. */
  leftovers: Record<string, LeftoverChoice>;
  /** Day of the close (date of any adjustment). */
  date: IsoDate;
}

export interface ClosePreview {
  month: Month;
  /** Balances according to the app before the adjustment. */
  app: Balances;
  /** Actual − app, per account and for the wallet: negative means less money than the app shows. */
  difference: Balances;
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
  /** Before `closeFrom`: the first blocker says from when the month can be closed. */
  tooEarly: boolean;
}

/** Actual − app, per account and for the wallet. */
function differences(h: Household, actual: Balances): Balances {
  const app = balances(h);
  assertCents(actual.cash);
  const accounts: Record<string, Cents> = {};
  for (const a of h.accounts) {
    const real = actual.accounts[a.id];
    if (real === undefined) continue;
    assertCents(real);
    if (real !== app.accounts[a.id]) accounts[a.id] = real - (app.accounts[a.id] ?? 0);
  }
  return { accounts, cash: actual.cash - app.cash };
}

/** The adjustment bookings for a difference found when reconciling (in the pot for the unforeseen). */
function adjustmentBookings(h: Household, month: Month, input: CloseInput, now: string): Booking[] {
  const diff = differences(h, input.actual);
  const buffer = bufferPot(h);
  const items: { diff: Cents; accountId?: string; note: string }[] = [
    ...activeAccounts(h, true)
      .filter((a) => diff.accounts[a.id])
      .map((a) => ({ diff: diff.accounts[a.id]!, accountId: a.id, note: h.accounts.length > 1 ? `Ausgleich ${a.name}` : 'Ausgleich Konto' })),
    ...(diff.cash !== 0 ? [{ diff: diff.cash, note: 'Ausgleich Bargeld' }] : []),
  ];
  if (items.length && !buffer) throw new RuleError('Für den Ausgleich fehlt der Topf für Unvorhergesehenes.');
  return items.map((it) => {
    const b: Booking = {
      id: newId(),
      month: month.id,
      date: input.date,
      // Less money than the app shows is an expense; more is an expense below zero (it adds to the pot).
      amount: -it.diff,
      kind: 'expense',
      till: it.accountId ? 'account' : 'cash',
      potId: buffer!.id,
      adjustment: true,
      note: it.note,
      createdAt: now,
    };
    if (it.accountId) b.accountId = it.accountId;
    return b;
  });
}

/**
 * Reconciles during the month: when the wallet or the account is not what the
 * app shows, the difference is booked as an adjustment in the pot for the
 * unforeseen, as at the close.
 */
export function reconcile(h: Household, actual: Balances, date: IsoDate, now: string): Household {
  const month = openMonth(h);
  if (!month) throw new RuleError('Gerade ist kein Monat offen.');
  const adjustments = adjustmentBookings(h, month, { actual, leftovers: {}, date }, now);
  return adjustments.length ? { ...h, bookings: [...h.bookings, ...adjustments] } : h;
}

/** Days at the end of a month in which it can be closed, so the next one can be planned after the salary (0.15.4). */
export const CLOSE_DAYS = 5;

/** The first day a month can be closed: the 27th of a month with 31 days. */
export function closeFrom(month: MonthId): IsoDate {
  return addDays(lastDay(month), -(CLOSE_DAYS - 1));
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
  const opens = closeFrom(month.id);
  const tooEarly = input.date < opens;
  if (tooEarly) blockers.push(`Abschließen kannst du ab dem ${formatDayMonth(opens)}.`);
  const openFixed = openFixedTotal(h, month);
  if (openFixed > 0) blockers.push('Bestätige zuerst die offenen festen Kosten oder nimm sie aus diesem Monat heraus.');
  if (openGiving(h, month) > 0) blockers.push('Die Spende dieses Monats ist noch nicht eingetragen.');
  for (const e of expectedStatus(h, month).filter((x) => x.state === 'open'))
    blockers.push(`${e.item.note} ist noch nicht eingegangen. Trag die Einnahme ein, oder streich sie, wenn sie diesen Monat nicht kommt.`);
  for (const s of saved) {
    const target = adjusted.pots.find((p) => p.id === s.targetId);
    if (!target || target.kind === 'monthly') blockers.push('Wähle, wofür zurückgelegt wird.');
  }
  return {
    month,
    app: { accounts: app.accounts, cash: app.cash },
    difference: differences(h, input.actual),
    rests,
    carry,
    saved,
    covered,
    nextAvailable: freeMoney(adjusted, month) + sum(Object.values(covered)),
    blockers,
    tooEarly,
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
      actual: { accounts: { ...balances(h).accounts, ...input.actual.accounts }, cash: input.actual.cash },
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

/** One recipient of the giving: the church, a mission, a neighbour in need. */
export interface Recipient {
  name: string;
  amount: Cents;
}

export interface PlanInput {
  month: MonthId;
  giving: Cents;
  /** Optional: the giving split among recipients; then it adds up to `giving`. */
  givingTo?: Recipient[];
  /** Optional: what the household thanks for, looking back on the closed month. */
  thanks?: string;
  /** Optional: income planned with before it comes in, such as the salary at the end of the month. */
  expected?: { note: string; amount: Cents }[];
  fixed: FixedItem[];
  plans: Record<string, Cents>;
  rates: Record<string, Cents>;
}

export interface PlanSummary {
  /** What is there to distribute, with the expected income. */
  available: Cents;
  /** Of it: expected, not yet come in. */
  expected: Cents;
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

/**
 * Plans and rates of a month as they were released: what was put aside during
 * the month out of a pot's plan (`fromPotId`, 0.15.4) is given back to that
 * plan and taken off the rate, because it was meant once, not for good.
 */
export function releasedPlan(h: Household, month: Month): { plans: Record<string, Cents>; rates: Record<string, Cents> } {
  const plans = { ...month.plans };
  const rates = { ...month.rates };
  for (const s of h.savings) {
    if (s.month !== month.id || !s.fromPotId) continue;
    plans[s.fromPotId] = (plans[s.fromPotId] ?? 0) + s.amount;
    rates[s.potId] = Math.max(0, (rates[s.potId] ?? 0) - s.amount);
  }
  return { plans, rates };
}

/**
 * The month the setup opened: the first of all. Its rates are no rates put
 * aside in it; they count from the next month on (0.15.5).
 */
export function isSetupMonth(h: Household, month: Month): boolean {
  return h.months.every((m) => m.id >= month.id);
}

/** A first plan for the next month: the giving, plans and rates of the last month, the fixed costs due. */
export function draftPlan(h: Household): PlanInput | undefined {
  const next = nextToPlan(h);
  if (!next) return undefined;
  const last = lastClosedMonth(h)!;
  const released = releasedPlan(h, last);
  const plans: Record<string, Cents> = {};
  for (const pot of monthlyPots(h)) plans[pot.id] = released.plans[pot.id] ?? 0;
  const rates: Record<string, Cents> = {};
  for (const pot of savingsPots(h)) rates[pot.id] = released.rates[pot.id] ?? 0;
  // The recipients of last month, if the giving was split.
  const given = givingBookings(h, last.id);
  const givingTo = given.length > 0 && given.every((b) => b.note) ? given.map((b) => ({ name: b.note!, amount: b.amount })) : undefined;
  // A loan without a last month stops when it is repaid.
  const fixed = fixedDue(h.fixedCosts, next.month).filter((item) => {
    const f = h.fixedCosts.find((x) => x.id === item.fixedCostId);
    return !f?.loan || loanStatus(h, f)!.open > 0;
  });
  // What was expected last month is expected again (the salary comes every month).
  const expected = (last.expected ?? []).filter((e) => !e.dropped).map((e) => ({ note: e.note, amount: e.amount }));
  return { month: next.month, giving: last.giving, givingTo, expected: expected.length ? expected : undefined, fixed, plans, rates };
}

export function summarizePlan(fromLastMonth: Cents, plan: PlanInput): PlanSummary {
  const expected = sum((plan.expected ?? []).map((e) => e.amount));
  const available = fromLastMonth + expected;
  const giving = plan.giving;
  const fixed = sum(plan.fixed.map((f) => f.amount));
  const pots = sum(Object.values(plan.plans));
  const rates = sum(Object.values(plan.rates));
  const distributed = giving + fixed + pots + rates;
  return { available, expected, giving, fixed, pots, rates, distributed, free: available - distributed };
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
  const expected = (plan.expected ?? []).filter((e) => e.amount > 0 || e.note.trim());
  for (const e of expected) {
    assertCents(e.amount);
    if (e.amount <= 0) throw new RuleError('Eine erwartete Einnahme braucht einen Betrag.');
    if (!e.note.trim()) throw new RuleError('Gib der erwarteten Einnahme einen Namen, etwa „Gehalt“.');
  }
  const amounts = [plan.giving, ...plan.fixed.map((f) => f.amount), ...Object.values(plan.plans), ...Object.values(plan.rates)];
  for (const a of amounts) {
    assertCents(a);
    if (a < 0) throw new RuleError('Kein Betrag kann unter 0 liegen.');
  }
  const summary = summarizePlan(next.available, plan);
  if (summary.free !== 0) throw new RuleError('Erst wenn nichts mehr frei ist, kann der Monat freigegeben werden.');
  const recipients = (plan.givingTo ?? []).filter((r) => r.amount > 0);
  for (const r of recipients) {
    assertCents(r.amount);
    if (!r.name.trim()) throw new RuleError('Jeder Empfänger der Spende braucht einen Namen.');
  }
  if (recipients.length > 0 && sum(recipients.map((r) => r.amount)) !== plan.giving)
    throw new RuleError('Die Empfänger ergeben zusammen nicht die Spende.');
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
    ...(expected.length ? { expected: expected.map((e) => ({ id: newId(), note: e.note.trim(), amount: e.amount })) } : {}),
  };
  const bookings: Booking[] = [];
  const gifts: { amount: Cents; note?: string }[] = recipients.length > 0 ? recipients.map((r) => ({ amount: r.amount, note: r.name.trim() })) : [{ amount: plan.giving }];
  for (const g of gifts)
    if (g.amount > 0)
      bookings.push({
        id: newId(),
        month: plan.month,
        date,
        amount: g.amount,
        kind: 'expense',
        till: 'account',
        accountId: mainAccount(h)?.id,
        giving: true,
        ...(g.note ? { note: g.note } : {}),
        createdAt: now,
      });
  const last = lastClosedMonth(h)!;
  const thanks = plan.thanks?.trim();
  const months = h.months.map((m) => {
    if (m.id !== last.id || (m.thanks ?? '') === (thanks ?? '')) return m;
    const { thanks: _, ...rest } = m;
    return thanks ? { ...rest, thanks } : rest;
  });
  const moves: SavingsMove[] = Object.entries(rates).map(([potId, amount]) => ({
    id: newId(),
    potId,
    month: plan.month,
    date,
    amount,
    source: 'rate',
    createdAt: now,
  }));
  return { ...h, months: [...months, month], bookings: [...h.bookings, ...bookings], savings: [...h.savings, ...moves] };
}

/** The day a fixed item falls due in its month. */
export const dueDate = (month: MonthId, item: FixedItem) => dayInMonth(month, item.day);
