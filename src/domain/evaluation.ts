/**
 * Evaluations (0.12.0): how much went to certain tags in a period ("Wie viel
 * habe ich bei Aldi ausgegeben?"), as a sum and month by month. Refunds with
 * the tag count against it. Counted by the day of the entry.
 */
import { addMonths, firstDay, lastDay, monthDiff, monthOf, monthName, formatNumeric, type IsoDate, type MonthId } from './dates';
import { newId, type Booking, type Evaluation, type EvaluationPeriod, type Household } from './model';
import { RuleError } from './actions';
import { hasTags, isTaggable, normalizeTags, knownTags } from './tags';
import { sum, type Cents } from './money';

export type PeriodKind = EvaluationPeriod['kind'];

export const PERIODS: readonly { value: PeriodKind; label: string }[] = [
  { value: 'month', label: 'Dieser Monat' },
  { value: 'lastMonth', label: 'Letzter Monat' },
  { value: 'last3', label: 'Letzte 3 Monate' },
  { value: 'year', label: 'Dieses Jahr' },
  { value: 'lastYear', label: 'Letztes Jahr' },
  { value: 'last12', label: 'Letzte 12 Monate' },
  { value: 'range', label: 'Eigener Zeitraum' },
];

/** The first and last day of the period, seen from today. */
export function periodRange(p: EvaluationPeriod, today: IsoDate): { from: IsoDate; to: IsoDate } {
  const m = monthOf(today);
  const year = today.slice(0, 4);
  switch (p.kind) {
    case 'month':
      return { from: firstDay(m), to: lastDay(m) };
    case 'lastMonth':
      return { from: firstDay(addMonths(m, -1)), to: lastDay(addMonths(m, -1)) };
    case 'last3':
      return { from: firstDay(addMonths(m, -2)), to: lastDay(m) };
    case 'year':
      return { from: `${year}-01-01`, to: `${year}-12-31` };
    case 'lastYear': {
      const y = String(Number(year) - 1);
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    }
    case 'last12':
      return { from: firstDay(addMonths(m, -11)), to: lastDay(m) };
    case 'range':
      return p.from <= p.to ? { from: p.from, to: p.to } : { from: p.to, to: p.from };
  }
}

/** "Dezember 2026", "Oktober bis Dezember 2026", "1.12.2026 bis 15.12.2026". */
export function periodText(p: EvaluationPeriod, today: IsoDate): string {
  const { from, to } = periodRange(p, today);
  if (p.kind === 'range') return from === to ? formatNumeric(from) : `${formatNumeric(from)} bis ${formatNumeric(to)}`;
  const a = monthOf(from);
  const b = monthOf(to);
  const label = (x: MonthId) => `${monthName(x)} ${x.slice(0, 4)}`;
  if (a === b) return label(a);
  if (a.slice(0, 4) === b.slice(0, 4)) return a.endsWith('-01') && b.endsWith('-12') ? `Das Jahr ${a.slice(0, 4)}` : `${monthName(a)} bis ${label(b)}`;
  return `${label(a)} bis ${label(b)}`;
}

/** What an entry adds to the sum: an expense its amount, a refund less. */
export function spentBy(b: Booking): Cents {
  return b.kind === 'refund' ? -b.amount : b.amount;
}

export interface EvaluationResult {
  from: IsoDate;
  to: IsoDate;
  /** The entries that count, newest first. */
  entries: Booking[];
  total: Cents;
  /** Month by month, every month of the period, also those without an entry. */
  months: { month: MonthId; spent: Cents }[];
  /** The total spread over the months of the period. */
  perMonth: Cents;
}

export function evaluate(h: Household, e: Pick<Evaluation, 'tags' | 'all' | 'period'>, today: IsoDate): EvaluationResult {
  const { from, to } = periodRange(e.period, today);
  const entries = h.bookings
    .filter((b) => isTaggable(b) && b.date >= from && b.date <= to && hasTags(b, e.tags, e.all))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const total = sum(entries.map(spentBy));
  const first = monthOf(from);
  const count = monthDiff(first, monthOf(to)) + 1;
  const months = Array.from({ length: count }, (_, i) => {
    const month = addMonths(first, i);
    return { month, spent: sum(entries.filter((b) => monthOf(b.date) === month).map(spentBy)) };
  });
  return { from, to, entries, total, months, perMonth: Math.round(total / count) };
}

/** A proposal for the name: the tags, joined. */
export function evaluationName(tags: readonly string[], all?: boolean): string {
  if (tags.length <= 1) return tags[0] ?? '';
  return all ? tags.join(' und ') : `${tags.slice(0, -1).join(', ')} oder ${tags.at(-1)}`;
}

/** Saves an evaluation under its name: a new one, or one already saved changed. */
export function saveEvaluation(h: Household, input: Omit<Evaluation, 'id'> & { id?: string }): Household {
  const name = input.name.replace(/\s+/g, ' ').trim();
  if (!name) throw new RuleError('Gib der Auswertung einen Namen.');
  const tags = normalizeTags(input.tags, knownTags(h));
  if (tags.length === 0) throw new RuleError('Wähle mindestens einen Tag.');
  const list = h.settings.evaluations ?? [];
  if (list.some((x) => x.id !== input.id && x.name.toLocaleLowerCase('de') === name.toLocaleLowerCase('de')))
    throw new RuleError(`Eine Auswertung „${name}“ gibt es schon.`);
  const saved: Evaluation = {
    id: input.id ?? newId(),
    name,
    tags,
    ...(input.all && tags.length > 1 ? { all: true } : {}),
    period: input.period,
  };
  const evaluations = input.id && list.some((x) => x.id === input.id) ? list.map((x) => (x.id === input.id ? saved : x)) : [...list, saved];
  return { ...h, settings: { ...h.settings, evaluations } };
}

export function deleteEvaluation(h: Household, id: string): Household {
  const evaluations = (h.settings.evaluations ?? []).filter((x) => x.id !== id);
  return { ...h, settings: { ...h.settings, evaluations } };
}
