/**
 * Money is kept and computed in whole cents only (integers). Display is German:
 * "1.234,56 €". Never red for money; a sign is a minus sign, nothing more.
 */
export type Cents = number;

const MINUS = '−';
const NBSP = ' ';

function groupThousands(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** "1.234,56 €". With `sign`, positive amounts get a "+". */
export function formatEuro(cents: Cents, opts: { sign?: boolean } = {}): string {
  assertCents(cents);
  const abs = Math.abs(cents);
  const euros = Math.floor(abs / 100);
  const rest = String(abs % 100).padStart(2, '0');
  const prefix = cents < 0 ? MINUS : opts.sign && cents > 0 ? '+' : '';
  return `${prefix}${groupThousands(euros)},${rest}${NBSP}€`;
}

/** Whole euros, rounded: "92 €", "1.400 €". For overviews where cents only distract. */
export function formatEuroWhole(cents: Cents, opts: { sign?: boolean } = {}): string {
  assertCents(cents);
  const euros = Math.round(Math.abs(cents) / 100);
  const prefix = cents < 0 && euros > 0 ? MINUS : opts.sign && cents > 0 ? '+' : '';
  return `${prefix}${groupThousands(euros)}${NBSP}€`;
}

/** Whole euros where the amount has no cents, otherwise with cents: "300 €", "23,80 €". */
export function formatEuroShort(cents: Cents, opts: { sign?: boolean } = {}): string {
  return cents % 100 === 0 ? formatEuroWhole(cents, opts) : formatEuro(cents, opts);
}

/** The amount for an input field: "1234,56" (no thousands dots, no sign of currency). */
export function toInputValue(cents: Cents): string {
  const abs = Math.abs(cents);
  const s = `${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
  return cents < 0 ? `-${s}` : s;
}

/**
 * Reads an amount as typed: "12", "12,5", "12,50", "1.234,56", "1234.56", "12 €".
 * Returns cents, or null when the text is no amount. A comma is always the
 * decimal mark; a dot is one only when no comma is there and one or two digits
 * follow it at the end.
 */
export function parseEuro(input: string, opts: { allowNegative?: boolean } = {}): Cents | null {
  let s = input.replace(/€/g, '').replace(/[\s  ]/g, '').replace(/−/g, '-');
  if (s === '') return null;
  let negative = false;
  if (s.startsWith('-')) {
    if (!opts.allowNegative) return null;
    negative = true;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }
  let whole: string;
  let frac = '';
  if (s.includes(',')) {
    const parts = s.split(',');
    if (parts.length !== 2) return null;
    whole = parts[0]!.replace(/\./g, '');
    frac = parts[1]!;
    if (!/^(\d{1,3}(\.\d{3})*|\d+)$/.test(parts[0]!) && parts[0] !== '') return null;
  } else if (/\.\d{1,2}$/.test(s) && (s.match(/\./g) ?? []).length === 1) {
    [whole, frac] = s.split('.') as [string, string];
  } else {
    if (!/^(\d{1,3}(\.\d{3})+|\d+)$/.test(s)) return null;
    whole = s.replace(/\./g, '');
  }
  if (whole === '') whole = '0';
  if (!/^\d+$/.test(whole) || !/^\d{0,2}$/.test(frac)) return null;
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0') || '0');
  if (!Number.isSafeInteger(cents)) return null;
  return negative ? -cents : cents;
}

/** Euros to cents, for tests and fixed data: euro(1680.6) → 168060. */
export function euro(amount: number): Cents {
  return Math.round(amount * 100);
}

export function sum(values: readonly Cents[]): Cents {
  return values.reduce((a, b) => a + b, 0);
}

export function assertCents(value: number): void {
  if (!Number.isSafeInteger(value)) throw new Error(`Not a whole number of cents: ${value}`);
}
