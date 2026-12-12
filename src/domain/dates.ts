/**
 * Dates as local calendar strings: a day is "2026-12-10", a month "2026-12".
 * No time zones in the stored data: what the user sees as the day is the day.
 */
export type IsoDate = string;
export type MonthId = string;

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const WEEKDAYS_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toIsoDate(d: Date): IsoDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The local day of a stored timestamp ("2026-12-12T08:30:00.000Z"), or undefined if it is none. */
export function dayOfTimestamp(ts: string): IsoDate | undefined {
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? undefined : toIsoDate(d);
}

export function parseIsoDate(date: IsoDate): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12);
}

export function monthOf(date: IsoDate): MonthId {
  return date.slice(0, 7);
}

export function monthParts(month: MonthId): [year: number, month: number] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return [y, m];
}

export function addMonths(month: MonthId, n: number): MonthId {
  const [y, m] = monthParts(month);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** Months from `from` to `to`: 0 for the same month, negative when `to` lies before. */
export function monthDiff(from: MonthId, to: MonthId): number {
  const [y1, m1] = monthParts(from);
  const [y2, m2] = monthParts(to);
  return y2 * 12 + m2 - (y1 * 12 + m1);
}

export function daysInMonth(month: MonthId): number {
  const [y, m] = monthParts(month);
  return new Date(y, m, 0).getDate();
}

export function firstDay(month: MonthId): IsoDate {
  return `${month}-01`;
}

export function lastDay(month: MonthId): IsoDate {
  return `${month}-${pad(daysInMonth(month))}`;
}

/** The given day of a month, moved to the last day where the month is shorter (31 → 28. Februar). */
export function dayInMonth(month: MonthId, day: number): IsoDate {
  return `${month}-${pad(Math.min(Math.max(1, day), daysInMonth(month)))}`;
}

/** Days left in the month of `date`, the day itself included: 22 on 10 December. */
export function daysLeftInMonth(date: IsoDate): number {
  return daysInMonth(monthOf(date)) - Number(date.slice(8, 10)) + 1;
}

export function monthName(month: MonthId | number): string {
  const m = typeof month === 'number' ? month : monthParts(month)[1];
  return MONTHS[m - 1]!;
}

export function monthNameShort(month: MonthId): string {
  return MONTHS_SHORT[monthParts(month)[1] - 1]!;
}

/** "Dezember 2026". */
export function monthLong(month: MonthId): string {
  return `${monthName(month)} ${monthParts(month)[0]}`;
}

/** "Donnerstag, 10. Dezember". */
export function formatLong(date: IsoDate): string {
  const d = parseIsoDate(date);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`;
}

/** "10. Dezember". */
export function formatDayMonth(date: IsoDate): string {
  const d = parseIsoDate(date);
  return `${d.getDate()}. ${MONTHS[d.getMonth()]}`;
}

/** "Do, 10. Dezember". */
export function formatMedium(date: IsoDate): string {
  const d = parseIsoDate(date);
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`;
}

/** "10.12.2026". */
export function formatNumeric(date: IsoDate): string {
  const [y, m, d] = date.split('-');
  return `${d}.${m}.${y}`;
}

export function weekdayShort(date: IsoDate): string {
  return WEEKDAYS_SHORT[parseIsoDate(date).getDay()]!;
}

export function weekdayLong(date: IsoDate): string {
  return WEEKDAYS[parseIsoDate(date).getDay()]!;
}

export function addDays(date: IsoDate, n: number): IsoDate {
  const d = parseIsoDate(date);
  d.setDate(d.getDate() + n);
  return toIsoDate(d);
}

/** The week runs from Monday to Sunday: its Monday and Sunday. */
export function weekRange(date: IsoDate): { start: IsoDate; end: IsoDate } {
  const day = parseIsoDate(date).getDay();
  const fromMonday = (day + 6) % 7;
  const start = addDays(date, -fromMonday);
  return { start, end: addDays(start, 6) };
}

/** ISO calendar week (Monday first; week 1 holds the first Thursday). */
export function isoWeek(date: IsoDate): number {
  const d = parseIsoDate(date);
  const thursday = new Date(d);
  thursday.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const firstThursday = new Date(thursday.getFullYear(), 0, 4, 12);
  firstThursday.setDate(firstThursday.getDate() + 3 - ((firstThursday.getDay() + 6) % 7));
  return 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
}

export function isValidIsoDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return toIsoDate(parseIsoDate(date)) === date;
}
