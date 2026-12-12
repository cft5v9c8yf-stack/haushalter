/**
 * Changes to the household. Each takes the data as it is and returns it
 * changed, untouched rows kept as they are (the store writes only what is new).
 * A rule that would be broken throws a RuleError with a sentence for the user.
 */
import { dayOfTimestamp, formatDayMonth, type IsoDate } from './dates';
import { accountById, activeAccounts, balances, byOrder, expectedStatus, fixedAccountId, fixedStatus, freeMoney, mainAccount, openMonth, potById, potRest, savingsBalance } from './ledger';
import { newId, type Account, type Loan, type Booking, type BookingKind, type FixedCost, type Household, type Month, type Pot, type PotKind, type Rhythm, type Till } from './model';
import { assertCents, sum, type Cents } from './money';
import { knownTags, normalizeTags } from './tags';

export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

function requireOpenMonth(h: Household): Month {
  const month = openMonth(h);
  if (!month) throw new RuleError('Gerade ist kein Monat freigegeben. Plane zuerst den neuen Monat.');
  return month;
}

/**
 * Nothing is entered before the books opened: what happened before the setup
 * (or before an account was added) is already in the balance entered then (0.15.6).
 */
function requireAfterOpening(h: Household, date: IsoDate, accountIds: (string | undefined)[]): void {
  const opened = h.settings.openedOn;
  if (opened && date < opened)
    throw new RuleError(`Vor dem ${formatDayMonth(opened)} trägst du nichts ein. Das steckt schon in dem Stand, den du bei der Einrichtung angegeben hast.`);
  for (const id of accountIds) {
    const acc = id ? accountById(h, id) : undefined;
    if (acc?.openedOn && date < acc.openedOn)
      throw new RuleError(`${acc.name} führst du erst seit dem ${formatDayMonth(acc.openedOn)}. Was davor war, steckt schon in seinem Anfangsstand.`);
  }
}

function requirePositive(amount: Cents): void {
  assertCents(amount);
  if (amount <= 0) throw new RuleError('Der Betrag muss größer als 0 sein.');
}

function replaceMonth(h: Household, month: Month): Household {
  return { ...h, months: h.months.map((m) => (m.id === month.id ? month : m)) };
}

// ------------------------------------------------------------------ bookings

export interface BookingInput {
  date: IsoDate;
  amount: Cents;
  kind: BookingKind;
  till: Till;
  /** Till 'account', withdrawal, transfer: which account; missing means the main account. */
  accountId?: string;
  /** Transfer: the account the money goes to. */
  toAccountId?: string;
  potId?: string;
  /** Expense and refund: what it was for (0.12.0). */
  tags?: string[];
  /** Income, withdrawal, transfer. */
  note?: string;
  /** Income: the expected income it brings in. */
  expectedId?: string;
}

/** The account a booking goes from: the one chosen, or the main account. */
function requireAccount(h: Household, id: string | undefined): string {
  const acc = id ? accountById(h, id) : mainAccount(h);
  if (!acc) throw new RuleError('Leg zuerst ein Konto an.');
  if (acc.archived) throw new RuleError(`${acc.name} wird nicht mehr geführt. Wähle ein anderes Konto.`);
  return acc.id;
}

/** An expected income of the open month that is still to come (or already brought in by `self`). */
function requireExpected(h: Household, id: string, self?: string): string {
  const month = requireOpenMonth(h);
  const s = expectedStatus(h, month).find((x) => x.item.id === id);
  if (!s) throw new RuleError('Diese erwartete Einnahme gehört nicht zum laufenden Monat.');
  if (s.state === 'received' && s.booking?.id !== self) throw new RuleError(`${s.item.note} ist schon als eingegangen eingetragen.`);
  return s.item.id;
}

function checkBooking(h: Household, input: BookingInput, self?: string): Omit<Booking, 'id' | 'month' | 'createdAt'> {
  requirePositive(input.amount);
  const note = input.note?.trim() || undefined;
  const tagList = normalizeTags(input.tags ?? [], knownTags(h));
  const tags = tagList.length ? tagList : undefined;
  if (input.kind === 'expense') {
    const pot = input.potId ? potById(h, input.potId) : undefined;
    if (!pot || pot.archived) throw new RuleError('Wähle den Topf, aus dem die Ausgabe geht.');
    const accountId = input.till === 'account' ? requireAccount(h, input.accountId) : undefined;
    return { date: input.date, amount: input.amount, kind: 'expense', till: input.till, accountId, potId: pot.id, tags };
  }
  if (input.kind === 'refund') {
    const pot = input.potId ? potById(h, input.potId) : undefined;
    if (!pot || pot.archived) throw new RuleError('Wähle den Topf, in den die Erstattung zurückgeht.');
    const accountId = input.till === 'account' ? requireAccount(h, input.accountId) : undefined;
    return { date: input.date, amount: input.amount, kind: 'refund', till: input.till, accountId, potId: pot.id, tags };
  }
  if (input.kind === 'income') {
    const accountId = input.till === 'account' ? requireAccount(h, input.accountId) : undefined;
    const expectedId = input.expectedId ? requireExpected(h, input.expectedId, self) : undefined;
    return { date: input.date, amount: input.amount, kind: 'income', till: input.till, accountId, expectedId, note };
  }
  if (input.kind === 'transfer') {
    const from = requireAccount(h, input.accountId);
    if (!input.toAccountId) throw new RuleError('Wähle das Konto, auf das das Geld geht.');
    const to = requireAccount(h, input.toAccountId);
    if (from === to) throw new RuleError('Umbuchen geht nur zwischen zwei verschiedenen Konten.');
    return { date: input.date, amount: input.amount, kind: 'transfer', till: 'account', accountId: from, toAccountId: to, note };
  }
  // Withdrawal: always from an account into the wallet.
  return { date: input.date, amount: input.amount, kind: 'withdrawal', till: 'account', accountId: requireAccount(h, input.accountId), note };
}

/** Drops the fields a booking does not use (no `undefined` keys in the stored rows). */
function tidy(b: Booking): Booking {
  const out = { ...b };
  for (const k of ['note', 'tags', 'potId', 'accountId', 'toAccountId', 'expectedId'] as const) if (out[k] === undefined) delete out[k];
  return out;
}

export function addBooking(h: Household, input: BookingInput, now: string): Household {
  const month = requireOpenMonth(h);
  const checked = checkBooking(h, input);
  requireAfterOpening(h, checked.date, [checked.accountId, checked.toAccountId]);
  const booking = tidy({ id: newId(), month: month.id, createdAt: now, ...checked });
  return { ...h, bookings: [...h.bookings, booking] };
}

function requireEditable(h: Household, id: string): Booking {
  const b = h.bookings.find((x) => x.id === id);
  if (!b) throw new RuleError('Diesen Eintrag gibt es nicht mehr.');
  if (h.months.find((m) => m.id === b.month)?.status !== 'open')
    throw new RuleError('Der Monat ist abgeschlossen. Eine Korrektur trägst du als neuen Eintrag im laufenden Monat ein.');
  return b;
}

/** Changes an ordinary booking (expense, income, refund, withdrawal, transfer) of the open month. */
export function updateBooking(h: Household, id: string, input: BookingInput): Household {
  const b = requireEditable(h, id);
  if (b.fixedCostId || b.giving || b.adjustment) throw new RuleError('Dieser Eintrag lässt sich hier nicht ändern.');
  const fresh = checkBooking(h, input, b.id);
  requireAfterOpening(h, fresh.date, [fresh.accountId, fresh.toAccountId]);
  const changed = tidy({ ...b, potId: undefined, accountId: undefined, toAccountId: undefined, expectedId: undefined, note: undefined, tags: undefined, ...fresh });
  if (!changed.note) delete changed.note;
  return { ...h, bookings: h.bookings.map((x) => (x.id === id ? changed : x)) };
}

/**
 * An expected income that does not come this month: dropped, it no longer
 * counts as there; what was planned with it is then missing in "noch nicht
 * verteilt". Taken back with `dropped` false.
 */
export function setExpectedDropped(h: Household, expectedId: string, dropped: boolean): Household {
  const month = requireOpenMonth(h);
  const s = expectedStatus(h, month).find((x) => x.item.id === expectedId);
  if (!s) throw new RuleError('Diese erwartete Einnahme gehört nicht zum laufenden Monat.');
  if (s.state === 'received') throw new RuleError(`${s.item.note} ist schon eingegangen.`);
  const expected = (month.expected ?? []).map((e) => {
    if (e.id !== expectedId) return e;
    const copy = { ...e };
    if (dropped) copy.dropped = true;
    else delete copy.dropped;
    return copy;
  });
  return replaceMonth(h, { ...month, expected });
}

export function deleteBooking(h: Household, id: string): Household {
  requireEditable(h, id);
  return { ...h, bookings: h.bookings.filter((x) => x.id !== id) };
}

/** Takes a deletion back: the booking returns as it was, while its month is open. */
export function restoreBooking(h: Household, b: Booking): Household {
  if (h.bookings.some((x) => x.id === b.id)) return h;
  if (h.months.find((m) => m.id === b.month)?.status !== 'open')
    throw new RuleError('Der Monat ist inzwischen abgeschlossen. Trag den Eintrag neu ein.');
  return { ...h, bookings: [...h.bookings, b] };
}

// ------------------------------------------------------------------ fixed costs of the month

/** Confirms that a fixed cost was debited: only now it leaves the account. */
export function confirmFixed(h: Household, fixedCostId: string, opts: { amount?: Cents; date: IsoDate }, now: string): Household {
  const month = requireOpenMonth(h);
  const status = fixedStatus(h, month).find((s) => s.item.fixedCostId === fixedCostId);
  if (!status) throw new RuleError('Diese feste Ausgabe steht nicht im Monatsplan.');
  if (status.state === 'paid') throw new RuleError('Diese feste Ausgabe ist schon bestätigt.');
  const amount = opts.amount ?? status.item.amount;
  requirePositive(amount);
  const booking: Booking = {
    id: newId(),
    month: month.id,
    date: opts.date,
    amount,
    kind: 'expense',
    till: 'account',
    accountId: requireAccount(h, fixedAccountId(h, fixedCostId)),
    fixedCostId,
    note: status.item.name,
    createdAt: now,
  };
  requireAfterOpening(h, booking.date, [booking.accountId]);
  let next: Household = { ...h, bookings: [...h.bookings, booking] };
  if (status.item.dropped) next = setFixedDropped(next, fixedCostId, false);
  return next;
}

/** Takes the confirmation back: the item is open again. */
export function unconfirmFixed(h: Household, fixedCostId: string): Household {
  const month = requireOpenMonth(h);
  return { ...h, bookings: h.bookings.filter((b) => !(b.month === month.id && b.fixedCostId === fixedCostId && b.kind === 'expense')) };
}

/** A fixed cost that does not fall due this month: its money is free again (or, undone, planned again). */
export function setFixedDropped(h: Household, fixedCostId: string, dropped: boolean): Household {
  const month = requireOpenMonth(h);
  const fixed = month.fixed.map((f) => {
    if (f.fixedCostId !== fixedCostId) return f;
    const copy = { ...f };
    if (dropped) copy.dropped = true;
    else delete copy.dropped;
    return copy;
  });
  return replaceMonth(h, { ...month, fixed });
}

/** Puts a fixed cost into the open month as well, paid for from money not yet distributed. */
export function addFixedToOpenMonth(h: Household, fixedCostId: string): Household {
  const month = requireOpenMonth(h);
  const f = h.fixedCosts.find((x) => x.id === fixedCostId);
  if (!f) throw new RuleError('Diese feste Ausgabe gibt es nicht.');
  if (month.fixed.some((x) => x.fixedCostId === fixedCostId)) return h;
  const fixed = [...month.fixed, { fixedCostId: f.id, name: f.name, amount: f.amount, day: f.day }].sort((a, b) => a.day - b.day);
  return replaceMonth(h, { ...month, fixed, start: month.start - f.amount });
}

// ------------------------------------------------------------------ giving

/** Gives the month's giving now (where it was not given at the start). */
export function giveNow(h: Household, date: IsoDate, now: string): Household {
  const month = requireOpenMonth(h);
  if (month.giving <= 0) throw new RuleError('Für diesen Monat ist nichts zum Geben geplant.');
  if (h.bookings.some((b) => b.month === month.id && b.giving)) throw new RuleError('Die Spende dieses Monats ist schon eingetragen.');
  const booking: Booking = {
    id: newId(),
    month: month.id,
    date,
    amount: month.giving,
    kind: 'expense',
    till: 'account',
    accountId: requireAccount(h, undefined),
    giving: true,
    createdAt: now,
  };
  requireAfterOpening(h, booking.date, [booking.accountId]);
  return { ...h, bookings: [...h.bookings, booking] };
}

// ------------------------------------------------------------------ plan of the open month

/** Changes a pot's plan in the open month; the difference comes from (or goes to) money not yet distributed. */
export function setPotPlan(h: Household, potId: string, plan: Cents): Household {
  const month = requireOpenMonth(h);
  assertCents(plan);
  if (plan < 0) throw new RuleError('Der Plan kann nicht unter 0 liegen.');
  const before = month.plans[potId] ?? 0;
  return replaceMonth(h, { ...month, plans: { ...month.plans, [potId]: plan }, start: month.start - (plan - before) });
}

// ------------------------------------------------------------------ savings

/**
 * Puts money aside into a goal or the reserve during the month: from money not
 * yet distributed (`from: 'free'`), or out of a running pot's plan.
 */
export function putAside(
  h: Household,
  input: { potId: string; amount: Cents; from: 'free' | string; date: IsoDate; note?: string },
  now: string,
): Household {
  const month = requireOpenMonth(h);
  requirePositive(input.amount);
  const target = potById(h, input.potId);
  if (!target || target.kind === 'monthly') throw new RuleError('Wähle ein Sparziel oder die Rücklage.');
  const note = input.note?.trim() || undefined;
  if (input.from === 'free') {
    if (input.amount > freeMoney(h, month)) throw new RuleError('So viel ist gerade nicht frei. Frei ist nur, was eingegangen und noch nicht verteilt ist.');
    const move = { id: newId(), potId: target.id, month: month.id, date: input.date, amount: input.amount, source: 'free' as const, note, createdAt: now };
    return { ...h, savings: [...h.savings, move] };
  }
  const pot = potById(h, input.from);
  if (!pot || pot.kind !== 'monthly') throw new RuleError('Wähle, woher das Geld kommt.');
  const plan = month.plans[pot.id] ?? 0;
  if (input.amount > plan) throw new RuleError(`Im Plan von ${pot.name} steht weniger als dieser Betrag.`);
  // Only what is still in the pot can be put aside, never what is already spent.
  if (input.amount > potRest(h, month, pot.id)) throw new RuleError(`In ${pot.name} ist nicht mehr so viel da.`);
  const move = {
    id: newId(),
    potId: target.id,
    month: month.id,
    date: input.date,
    amount: input.amount,
    source: 'rate' as const,
    note: note ?? `Aus ${pot.name}`,
    fromPotId: pot.id,
    createdAt: now,
  };
  const changed = { ...month, plans: { ...month.plans, [pot.id]: plan - input.amount }, rates: { ...month.rates, [target.id]: (month.rates[target.id] ?? 0) + input.amount } };
  return { ...replaceMonth(h, changed), savings: [...h.savings, move] };
}

/** Takes money out of a goal or the reserve back into what is to be distributed this month. */
export function takeBack(h: Household, input: { potId: string; amount: Cents; date: IsoDate; note?: string }, now: string): Household {
  const month = requireOpenMonth(h);
  requirePositive(input.amount);
  if (input.amount > savingsBalance(h, input.potId)) throw new RuleError('So viel liegt dort nicht.');
  const move = { id: newId(), potId: input.potId, month: month.id, date: input.date, amount: -input.amount, source: 'free' as const, note: input.note?.trim() || undefined, createdAt: now };
  return { ...h, savings: [...h.savings, move] };
}

// ------------------------------------------------------------------ pots

export interface PotInput {
  name: string;
  kind: PotKind;
  target?: Cents;
  targetMonth?: string;
}

function cleanPot(input: PotInput): Pick<Pot, 'name' | 'kind' | 'target' | 'targetMonth'> {
  const name = input.name.trim();
  if (!name) throw new RuleError('Gib dem Topf einen Namen.');
  const pot: Pick<Pot, 'name' | 'kind' | 'target' | 'targetMonth'> = { name, kind: input.kind };
  if (input.kind === 'goal') {
    if (input.target !== undefined) {
      requirePositive(input.target);
      pot.target = input.target;
    }
    if (input.targetMonth) pot.targetMonth = input.targetMonth;
  }
  return pot;
}

export function addPot(h: Household, input: PotInput, now: string): { household: Household; pot: Pot } {
  if (input.kind === 'reserve' && h.pots.some((p) => p.kind === 'reserve' && !p.archived))
    throw new RuleError('Es gibt schon eine Rücklage.');
  const order = Math.max(0, ...h.pots.map((p) => p.order)) + 1;
  const pot: Pot = { id: newId(), order, createdAt: now, ...cleanPot(input) };
  return { household: { ...h, pots: [...h.pots, pot] }, pot };
}

export function updatePot(h: Household, id: string, input: Omit<PotInput, 'kind'>): Household {
  const pot = potById(h, id);
  if (!pot) throw new RuleError('Diesen Topf gibt es nicht.');
  const changed: Pot = { ...pot, ...cleanPot({ ...input, kind: pot.kind }) };
  if (pot.kind === 'goal') {
    if (input.target === undefined) delete changed.target;
    if (!input.targetMonth) delete changed.targetMonth;
  }
  return { ...h, pots: h.pots.map((p) => (p.id === id ? changed : p)) };
}

/**
 * Puts the given pots in this order (as arranged on Heute). They take the
 * places they had among themselves; every other pot keeps its own.
 */
export function reorderPots(h: Household, ids: readonly string[]): Household {
  const slots = ids
    .map((id) => potById(h, id)?.order)
    .filter((o): o is number => o !== undefined)
    .sort((a, b) => a - b);
  if (slots.length !== ids.length || new Set(ids).size !== ids.length) throw new RuleError('Diese Töpfe gibt es so nicht.');
  const place = new Map(ids.map((id, i) => [id, slots[i]!]));
  return { ...h, pots: h.pots.map((p) => (place.has(p.id) && place.get(p.id) !== p.order ? { ...p, order: place.get(p.id)! } : p)) };
}

/** How a running pot or a savings goal shows on Heute: pinned or not, and as a wide tile. */
export function setPotTile(h: Household, id: string, tile: { pinned: boolean; wide: boolean }): Household {
  const pot = potById(h, id);
  if (!pot || pot.kind === 'reserve') throw new RuleError('Auf „Heute“ stehen die Töpfe des Monats und die Sparziele.');
  const changed = { ...pot };
  if (tile.pinned) delete changed.unpinned;
  else changed.unpinned = true;
  if (tile.wide) changed.wide = true;
  else delete changed.wide;
  return { ...h, pots: h.pots.map((p) => (p.id === id ? changed : p)) };
}

export function setPotArchived(h: Household, id: string, archived: boolean): Household {
  const pot = potById(h, id);
  if (!pot) return h;
  if (archived && pot.kind !== 'monthly' && savingsBalance(h, id) !== 0)
    throw new RuleError('Solange dort Geld liegt, bleibt das Ziel stehen. Nimm es vorher zurück oder gib es aus.');
  const changed = { ...pot };
  if (archived) changed.archived = true;
  else delete changed.archived;
  return { ...h, pots: h.pots.map((p) => (p.id === id ? changed : p)) };
}

/** Moves a pot one place up or down among the pots of its group. */
export function movePot(h: Household, id: string, dir: -1 | 1): Household {
  const pot = potById(h, id);
  if (!pot) return h;
  const group = h.pots.filter((p) => (pot.kind === 'monthly' ? p.kind === 'monthly' : p.kind !== 'monthly') && !p.archived).sort((a, b) => a.order - b.order);
  const i = group.findIndex((p) => p.id === id);
  const j = i + dir;
  if (j < 0 || j >= group.length) return h;
  const other = group[j]!;
  return {
    ...h,
    pots: h.pots.map((p) => (p.id === pot.id ? { ...p, order: other.order } : p.id === other.id ? { ...p, order: pot.order } : p)),
  };
}

// ------------------------------------------------------------------ fixed cost templates

export interface FixedCostInput {
  name: string;
  amount: Cents;
  day: number;
  rhythm: Rhythm;
  month?: number;
  /** The account it is debited from; missing means the main account. */
  accountId?: string;
  /** A loan or instalment plan behind the rate; missing means none. */
  loan?: Loan;
}

/** Checks a loan; throws a sentence for the user when something does not fit. */
function cleanLoan(loan: Loan): Loan {
  assertCents(loan.total);
  assertCents(loan.repaidBefore);
  if (loan.total <= 0) throw new RuleError('Gib an, wie viel das Darlehen insgesamt beträgt.');
  if (loan.repaidBefore < 0 || loan.repaidBefore > loan.total) throw new RuleError('Schon abbezahlt kann nicht mehr sein als der Betrag insgesamt.');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(loan.start)) throw new RuleError('Wähle den Monat der ersten Rate.');
  if (loan.end !== undefined && (!/^\d{4}-(0[1-9]|1[0-2])$/.test(loan.end) || loan.end < loan.start))
    throw new RuleError('Die letzte Rate liegt nach der ersten.');
  if (loan.interest !== undefined && (!Number.isFinite(loan.interest) || loan.interest < 0 || loan.interest > 100))
    throw new RuleError('Der Zinssatz liegt zwischen 0 und 100 %.');
  const out: Loan = { total: loan.total, repaidBefore: loan.repaidBefore, start: loan.start };
  if (loan.end) out.end = loan.end;
  if (loan.interest !== undefined) out.interest = loan.interest;
  if (loan.correction) {
    assertCents(loan.correction);
    out.correction = loan.correction;
  }
  return out;
}

function cleanFixed(input: FixedCostInput): Pick<FixedCost, 'name' | 'amount' | 'day' | 'rhythm' | 'month'> {
  const name = input.name.trim();
  if (!name) throw new RuleError('Gib der festen Ausgabe einen Namen.');
  requirePositive(input.amount);
  if (!Number.isInteger(input.day) || input.day < 1 || input.day > 31) throw new RuleError('Der Tag liegt zwischen 1 und 31.');
  if (input.rhythm === 'yearly') {
    if (!input.month || input.month < 1 || input.month > 12) throw new RuleError('Wähle den Monat, in dem sie fällig ist.');
    return { name, amount: input.amount, day: input.day, rhythm: 'yearly', month: input.month };
  }
  return { name, amount: input.amount, day: input.day, rhythm: 'monthly' };
}

export function addFixedCost(h: Household, input: FixedCostInput, now: string): { household: Household; fixedCost: FixedCost } {
  const order = Math.max(0, ...h.fixedCosts.map((f) => f.order)) + 1;
  const fixedCost: FixedCost = { id: newId(), order, createdAt: now, ...cleanFixed(input) };
  if (input.accountId) fixedCost.accountId = requireAccount(h, input.accountId);
  if (input.loan) fixedCost.loan = cleanLoan(input.loan);
  return { household: { ...h, fixedCosts: [...h.fixedCosts, fixedCost] }, fixedCost };
}

/** Changes the template; the open month keeps what it planned (it applies from the next plan). */
export function updateFixedCost(h: Household, id: string, input: FixedCostInput): Household {
  const f = h.fixedCosts.find((x) => x.id === id);
  if (!f) throw new RuleError('Diese feste Ausgabe gibt es nicht.');
  const changed: FixedCost = { ...f, ...cleanFixed(input) };
  if (changed.rhythm === 'monthly') delete changed.month;
  if (input.accountId) changed.accountId = requireAccount(h, input.accountId);
  else delete changed.accountId;
  if (input.loan) changed.loan = cleanLoan(input.loan);
  else delete changed.loan;
  return { ...h, fixedCosts: h.fixedCosts.map((x) => (x.id === id ? changed : x)) };
}

/**
 * Sets what is still open on a loan, as the bank statement shows it. With
 * interest not every rate is repayment; this brings the app back in line.
 */
export function setLoanOpen(h: Household, fixedCostId: string, open: Cents): Household {
  const f = h.fixedCosts.find((x) => x.id === fixedCostId);
  if (!f?.loan) throw new RuleError('Dieses Darlehen gibt es nicht.');
  assertCents(open);
  if (open < 0 || open > f.loan.total) throw new RuleError('Offen kann nicht mehr sein als der Betrag insgesamt.');
  // Only `correction` changes; the confirmed rates and what was repaid before stay as they are.
  const rates = sum(h.bookings.filter((b) => b.kind === 'expense' && b.fixedCostId === f.id).map((b) => b.amount));
  const correction = f.loan.total - open - rates - f.loan.repaidBefore;
  const loan: Loan = { ...f.loan, correction };
  if (!correction) delete loan.correction;
  const changed: FixedCost = { ...f, loan };
  return { ...h, fixedCosts: h.fixedCosts.map((x) => (x.id === f.id ? changed : x)) };
}

/** Holds a fixed cost at the top of its list, or lets it go back to its place by day. */
export function setFixedCostPinned(h: Household, id: string, pinned: boolean): Household {
  if (!h.fixedCosts.some((f) => f.id === id)) throw new RuleError('Diese feste Ausgabe gibt es nicht.');
  return {
    ...h,
    fixedCosts: h.fixedCosts.map((f) => {
      if (f.id !== id) return f;
      const copy = { ...f };
      if (pinned) copy.pinned = true;
      else delete copy.pinned;
      return copy;
    }),
  };
}

export function setFixedCostArchived(h: Household, id: string, archived: boolean): Household {
  return {
    ...h,
    fixedCosts: h.fixedCosts.map((f) => {
      if (f.id !== id) return f;
      const copy = { ...f };
      if (archived) copy.archived = true;
      else delete copy.archived;
      return copy;
    }),
  };
}

// ------------------------------------------------------------------ accounts

function cleanAccountName(h: Household, name: string, id?: string): string {
  const n = name.trim();
  if (!n) throw new RuleError('Gib dem Konto einen Namen.');
  if (h.accounts.some((a) => a.id !== id && !a.archived && a.name.toLowerCase() === n.toLowerCase()))
    throw new RuleError('Ein Konto mit diesem Namen gibt es schon.');
  return n;
}

/**
 * Adds an account. Money already in it is new to the plan: it counts as not yet
 * distributed in the running month (so the check sum still holds).
 */
/** Takes up an account with its balance on `date` (default: the day of `now`); its cash book opens then. */
export function addAccount(h: Household, input: { name: string; balance: Cents; date?: IsoDate }, now: string): { household: Household; account: Account } {
  assertCents(input.balance);
  const name = cleanAccountName(h, input.name);
  const month = openMonth(h);
  if (input.balance !== 0 && !month && h.settings.setupDone)
    throw new RuleError('Ein Konto, auf dem schon Geld liegt, legst du an, wenn ein Monat läuft. Ein leeres geht jederzeit.');
  const order = Math.max(0, ...h.accounts.map((a) => a.order)) + 1;
  const account: Account = { id: newId(), name, order, opening: input.balance, createdAt: now };
  const openedOn = input.date ?? dayOfTimestamp(now);
  if (openedOn) account.openedOn = openedOn;
  let next: Household = { ...h, accounts: [...h.accounts, account] };
  if (month && input.balance !== 0) next = replaceMonth(next, { ...month, start: month.start + input.balance });
  return { household: next, account };
}

export function renameAccount(h: Household, id: string, name: string): Household {
  const acc = accountById(h, id);
  if (!acc) throw new RuleError('Dieses Konto gibt es nicht.');
  const changed = { ...acc, name: cleanAccountName(h, name, id) };
  return { ...h, accounts: h.accounts.map((a) => (a.id === id ? changed : a)) };
}

/** Makes an account the main account: it moves to the top. */
export function setMainAccount(h: Household, id: string): Household {
  const acc = accountById(h, id);
  if (!acc || acc.archived) throw new RuleError('Dieses Konto gibt es nicht.');
  const order = Math.min(...h.accounts.map((a) => a.order)) - 1;
  return { ...h, accounts: h.accounts.map((a) => (a.id === id ? { ...a, order } : a)) };
}

/** An account no longer used: only when nothing is in it, and never the last one. */
export function setAccountArchived(h: Household, id: string, archived: boolean): Household {
  const acc = accountById(h, id);
  if (!acc) return h;
  if (archived) {
    if (activeAccounts(h).length <= 1) throw new RuleError('Ein Konto braucht Haushalter mindestens.');
    if ((balances(h).accounts[id] ?? 0) !== 0)
      throw new RuleError(`Auf ${acc.name} liegt noch Geld. Buche es zuerst um, dann lässt es sich ablegen.`);
  }
  const changed = { ...acc };
  if (archived) changed.archived = true;
  else delete changed.archived;
  return { ...h, accounts: h.accounts.map((a) => (a.id === id ? changed : a)).sort(byOrder) };
}
