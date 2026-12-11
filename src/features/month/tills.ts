/**
 * The places money lies, for reconciling: each account, then the wallet.
 * Used when closing a month and on the balance page.
 */
import { accountLabel, activeAccounts, balances } from '../../domain/ledger';
import type { Balances, Household } from '../../domain/model';
import type { Cents } from '../../domain/money';

/** Row key of the wallet. */
export const CASH_KEY = '#cash';

export interface TillRow {
  key: string;
  /** "Konto", the account's name, or "Geldbeutel". */
  label: string;
  /** Balance according to the app. */
  app: Cents;
  /** An account may be overdrawn; the wallet may not. */
  allowNegative: boolean;
}

/** Typed amounts by row key; null while a field holds no amount. */
export type Typed = Record<string, Cents | null>;

export function tillRows(h: Household): TillRow[] {
  const b = balances(h);
  // A filed-away account still shows if, against the rule, money is left on it.
  const accounts = activeAccounts(h, true).filter((a) => !a.archived || (b.accounts[a.id] ?? 0) !== 0);
  return [
    ...accounts.map((a) => ({ key: a.id, label: accountLabel(h, a.id), app: b.accounts[a.id] ?? 0, allowNegative: true })),
    { key: CASH_KEY, label: 'Geldbeutel', app: b.cash, allowNegative: false },
  ];
}

export function typedFromApp(rows: TillRow[]): Typed {
  return Object.fromEntries(rows.map((r) => [r.key, r.app]));
}

/** The typed amounts as balances, or null while one is missing. */
export function toBalances(rows: TillRow[], typed: Typed): Balances | null {
  const accounts: Record<string, Cents> = {};
  let cash: Cents = 0;
  for (const r of rows) {
    const v = typed[r.key] ?? (r.key in typed ? null : r.app);
    if (v === null) return null;
    if (r.key === CASH_KEY) cash = v;
    else accounts[r.key] = v;
  }
  return { accounts, cash };
}

/** Difference of one row in a preview: actual − app. */
export function rowDifference(diff: Balances | undefined, key: string): Cents {
  if (!diff) return 0;
  return key === CASH_KEY ? diff.cash : (diff.accounts[key] ?? 0);
}
