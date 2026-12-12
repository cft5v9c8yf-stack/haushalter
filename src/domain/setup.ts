/**
 * The first start, in the order of the month: giving, fixed costs, pots with
 * their plan, savings goals, then account and wallet. The month it is set up
 * in is already under way, so what has already gone out this month is entered
 * as well; the opening balances are chosen so that the computed balances are
 * exactly what was entered. What went out before the setup is booked on the
 * first account, the main account. These bookings carry `setup`: the cash
 * book opens on the day of the setup with the balances entered (0.15.6).
 */
import { dayInMonth, firstDay, monthOf, type IsoDate, type MonthId } from './dates';
import { RuleError, type FixedCostInput } from './actions';
import { fixedDue } from './ledger';
import { newId, type Account, type Booking, type FixedCost, type Household, type Month, type Pot, type SavingsMove } from './model';
import { assertCents, sum, type Cents } from './money';
import { SETUP_NOTE } from './tags';

export interface SetupFixed extends FixedCostInput {
  /** Already debited this month. */
  paidThisMonth: boolean;
}

export interface SetupPot {
  name: string;
  plan: Cents;
  /** Already spent from it this month, before the app. */
  spent: Cents;
  buffer?: boolean;
}

export interface SetupSaving {
  name: string;
  kind: 'goal' | 'reserve';
  /** Already put aside. */
  saved: Cents;
  target?: Cents;
  targetMonth?: MonthId;
  /** Rate per month, as a first plan for the next months. */
  rate: Cents;
}

export interface SetupInput {
  today: IsoDate;
  giving: Cents;
  /** The giving of this month is already given. */
  givenThisMonth: boolean;
  fixed: SetupFixed[];
  pots: SetupPot[];
  savings: SetupSaving[];
  /** The accounts with their balance today; the first is the main account. */
  accounts: SetupAccount[];
  cash: Cents;
}

export interface SetupAccount {
  name: string;
  balance: Cents;
}

/** The suggestions of the first start: four pots, the goal Urlaub, and the reserve. */
export const DEFAULT_POTS: readonly SetupPot[] = [
  { name: 'Lebensmittel', plan: 0, spent: 0 },
  { name: 'Tanken', plan: 0, spent: 0 },
  { name: 'Haushalt', plan: 0, spent: 0 },
  { name: 'Unvorhergesehenes', plan: 0, spent: 0, buffer: true },
];

export const DEFAULT_SAVINGS: readonly SetupSaving[] = [
  { name: 'Urlaub', kind: 'goal', saved: 0, rate: 0 },
  { name: 'Rücklage', kind: 'reserve', saved: 0, rate: 0 },
];

export interface SetupPreview {
  month: MonthId;
  holdings: Cents;
  saved: Cents;
  rests: Cents;
  openFixed: Cents;
  openGiving: Cents;
  /** What is on account and in the wallet and not in any pot: may be negative when more is planned than is there. */
  notDistributed: Cents;
}

export function previewSetup(input: SetupInput): SetupPreview {
  const month = monthOf(input.today);
  const due = new Set(fixedDue(input.fixed.map((f, i) => fixedFrom(f, i, '')), month).map((f) => f.fixedCostId));
  const holdings = sum(input.accounts.map((a) => a.balance)) + input.cash;
  const saved = sum(input.savings.map((s) => s.saved));
  const rests = sum(input.pots.map((p) => p.plan - p.spent));
  const openFixed = sum(input.fixed.filter((f, i) => due.has(String(i)) && !f.paidThisMonth).map((f) => f.amount));
  const openGiving = input.givenThisMonth ? 0 : input.giving;
  return { month, holdings, saved, rests, openFixed, openGiving, notDistributed: holdings - saved - rests - openFixed - openGiving };
}

function fixedFrom(f: FixedCostInput, i: number, now: string): FixedCost {
  const base = { id: String(i), name: f.name.trim(), amount: f.amount, day: f.day, order: i + 1, createdAt: now };
  return f.rhythm === 'yearly' ? { ...base, rhythm: 'yearly', month: f.month } : { ...base, rhythm: 'monthly' };
}

export function setupHousehold(input: SetupInput, now: string): Household {
  const monthId = monthOf(input.today);
  for (const a of [input.giving, input.cash, ...input.accounts.map((x) => x.balance)]) assertCents(a);
  if (input.accounts.length === 0) throw new RuleError('Leg mindestens ein Konto an.');
  const names = input.accounts.map((a) => a.name.trim());
  if (names.some((n) => !n)) throw new RuleError('Jedes Konto braucht einen Namen.');
  if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) throw new RuleError('Zwei Konten haben denselben Namen.');
  const accounts: Account[] = input.accounts.map((a, i) => ({ id: newId(), name: names[i]!, order: i + 1, opening: a.balance, openedOn: input.today, createdAt: now }));
  const main = accounts[0]!.id;
  if (input.giving < 0) throw new RuleError('Die Spende kann nicht unter 0 liegen.');
  const potNames = input.pots.map((p) => p.name.trim());
  if (potNames.some((n) => !n)) throw new RuleError('Jeder Topf braucht einen Namen.');
  if (input.pots.length === 0) throw new RuleError('Lege mindestens einen Topf an.');
  if (input.savings.filter((s) => s.kind === 'reserve').length > 1) throw new RuleError('Es gibt nur eine Rücklage.');

  const fixedCosts: FixedCost[] = input.fixed.map((f, i) => {
    if (!f.name.trim()) throw new RuleError('Jede feste Ausgabe braucht einen Namen.');
    if (f.amount <= 0) throw new RuleError(`Gib für ${f.name.trim()} einen Betrag an.`);
    return { ...fixedFrom(f, i, now), id: newId() };
  });
  const potsRunning: Pot[] = input.pots.map((p, i) => {
    const pot: Pot = { id: newId(), name: p.name.trim(), order: i + 1, kind: 'monthly', createdAt: now };
    if (p.buffer) pot.buffer = true;
    return pot;
  });
  if (!potsRunning.some((p) => p.buffer)) {
    const named = potsRunning.find((p) => p.name === 'Unvorhergesehenes');
    if (named) named.buffer = true;
  }
  const potsSaving: Pot[] = input.savings.map((s, i) => {
    if (!s.name.trim()) throw new RuleError('Jedes Sparziel braucht einen Namen.');
    const pot: Pot = { id: newId(), name: s.name.trim(), order: input.pots.length + i + 1, kind: s.kind, createdAt: now };
    if (s.kind === 'goal' && s.target) pot.target = s.target;
    if (s.kind === 'goal' && s.targetMonth) pot.targetMonth = s.targetMonth;
    return pot;
  });

  const bookings: Booking[] = [];
  if (input.giving > 0 && input.givenThisMonth)
    bookings.push({ id: newId(), month: monthId, date: firstDay(monthId), amount: input.giving, kind: 'expense', till: 'account', accountId: main, giving: true, setup: true, createdAt: now });
  const due = fixedDue(fixedCosts, monthId);
  input.fixed.forEach((f, i) => {
    const fc = fixedCosts[i]!;
    if (!f.paidThisMonth || !due.some((d) => d.fixedCostId === fc.id)) return;
    bookings.push({
      id: newId(),
      month: monthId,
      date: dayInMonth(monthId, fc.day) <= input.today ? dayInMonth(monthId, fc.day) : input.today,
      amount: fc.amount,
      kind: 'expense',
      till: 'account',
      accountId: main,
      fixedCostId: fc.id,
      note: fc.name,
      setup: true,
      createdAt: now,
    });
  });
  input.pots.forEach((p, i) => {
    assertCents(p.plan);
    assertCents(p.spent);
    if (p.plan < 0 || p.spent < 0) throw new RuleError('Plan und Ausgegebenes können nicht unter 0 liegen.');
    if (p.spent > 0)
      bookings.push({
        id: newId(),
        month: monthId,
        date: input.today,
        amount: p.spent,
        kind: 'expense',
        till: 'account',
        accountId: main,
        potId: potsRunning[i]!.id,
        note: SETUP_NOTE,
        setup: true,
        createdAt: now,
      });
  });
  const savings: SavingsMove[] = [];
  input.savings.forEach((s, i) => {
    assertCents(s.saved);
    if (s.saved < 0) throw new RuleError('Zurückgelegtes kann nicht unter 0 liegen.');
    if (s.saved > 0)
      savings.push({ id: newId(), potId: potsSaving[i]!.id, month: monthId, date: input.today, amount: s.saved, source: 'start', note: 'Bei der Einrichtung', createdAt: now });
  });

  const preview = previewSetup(input);
  const month: Month = {
    id: monthId,
    status: 'open',
    giving: input.giving,
    plans: Object.fromEntries(input.pots.map((p, i) => [potsRunning[i]!.id, p.plan])),
    carry: {},
    rates: Object.fromEntries(input.savings.map((s, i) => [potsSaving[i]!.id, s.rate]).filter(([, r]) => (r as number) > 0)),
    fixed: due,
    start: preview.notDistributed,
    releasedAt: now,
  };
  // Opening balances: what was entered, plus what the setup books as already gone out (all from the main account).
  accounts[0]!.opening += sum(bookings.map((b) => b.amount));
  return {
    settings: { id: 'me', setupDone: true, opening: { cash: input.cash }, openedOn: input.today, averageMonths: 3, createdAt: now },
    accounts,
    pots: [...potsRunning, ...potsSaving],
    fixedCosts,
    months: [month],
    bookings,
    savings,
  };
}
