import { describe, expect, it } from 'vitest';
import { addBooking, RuleError } from './actions';
import { deleteEvaluation, evaluate, evaluationName, periodRange, periodText, saveEvaluation } from './evaluation';
import { exampleDecember10, potId } from './example';
import { euro } from './money';

const today = '2026-12-10';

describe('evaluation', () => {
  it('knows its period, seen from today', () => {
    expect(periodRange({ kind: 'month' }, today)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(periodRange({ kind: 'lastMonth' }, '2027-01-05')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(periodRange({ kind: 'last3' }, today)).toEqual({ from: '2026-10-01', to: '2026-12-31' });
    expect(periodRange({ kind: 'lastYear' }, today)).toEqual({ from: '2025-01-01', to: '2025-12-31' });
    expect(periodRange({ kind: 'last12' }, today)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(periodRange({ kind: 'range', from: '2026-12-09', to: '2026-12-01' }, today)).toEqual({ from: '2026-12-01', to: '2026-12-09' });
    expect(periodText({ kind: 'month' }, today)).toBe('Dezember 2026');
    expect(periodText({ kind: 'last3' }, today)).toBe('Oktober bis Dezember 2026');
    expect(periodText({ kind: 'year' }, today)).toBe('Das Jahr 2026');
    expect(periodText({ kind: 'range', from: '2026-12-01', to: '2026-12-09' }, today)).toBe('01.12.2026 bis 09.12.2026');
  });

  it('adds what went to a tag; a refund with it counts against it', () => {
    let h = exampleDecember10();
    const r = evaluate(h, { tags: ['aldi'], period: { kind: 'month' } }, today);
    expect(r.total).toBe(euro(349.6 + 49.5));
    expect(r.entries.map((b) => b.date)).toEqual(['2026-12-08', '2026-12-07']);
    h = addBooking(h, { date: '2026-12-10', amount: euro(9.6), kind: 'refund', till: 'cash', potId: potId(h, 'Lebensmittel'), tags: ['Aldi'] }, 'n');
    expect(evaluate(h, { tags: ['Aldi'], period: { kind: 'month' } }, today).total).toBe(euro(389.5));
  });

  it('with several tags counts an entry once, and with "all" only those with every tag', () => {
    const h = exampleDecember10();
    const any = evaluate(h, { tags: ['Aldi', 'Großeinkauf', 'Rewe'], period: { kind: 'month' } }, today);
    expect(any.total).toBe(euro(349.6 + 49.5 + 112.4));
    const all = evaluate(h, { tags: ['Aldi', 'Großeinkauf'], all: true, period: { kind: 'month' } }, today);
    expect(all.total).toBe(euro(349.6));
  });

  it('goes month by month, also through months without an entry', () => {
    const h = exampleDecember10();
    const r = evaluate(h, { tags: ['Aldi'], period: { kind: 'last3' } }, today);
    expect(r.months).toEqual([
      { month: '2026-10', spent: 0 },
      { month: '2026-11', spent: 0 },
      { month: '2026-12', spent: euro(399.1) },
    ]);
    expect(r.perMonth).toBe(Math.round(euro(399.1) / 3));
  });

  it('is saved under a name, changed, and deleted', () => {
    let h = exampleDecember10();
    expect(evaluationName(['Aldi', 'Rewe', 'Lidl'])).toBe('Aldi, Rewe oder Lidl');
    expect(() => saveEvaluation(h, { name: ' ', tags: ['Aldi'], period: { kind: 'year' } })).toThrow(RuleError);
    expect(() => saveEvaluation(h, { name: 'Leer', tags: [], period: { kind: 'year' } })).toThrow('Wähle mindestens einen Tag.');
    h = saveEvaluation(h, { name: ' Aldi  im Jahr ', tags: ['aldi'], period: { kind: 'year' } });
    const saved = h.settings.evaluations![0]!;
    expect([saved.name, saved.tags]).toEqual(['Aldi im Jahr', ['Aldi']]);
    expect(() => saveEvaluation(h, { name: 'aldi im jahr', tags: ['Rewe'], period: { kind: 'year' } })).toThrow('Eine Auswertung „aldi im jahr“ gibt es schon.');
    h = saveEvaluation(h, { ...saved, period: { kind: 'month' } });
    expect(h.settings.evaluations).toHaveLength(1);
    expect(h.settings.evaluations![0]!.period).toEqual({ kind: 'month' });
    expect(deleteEvaluation(h, saved.id).settings.evaluations).toEqual([]);
  });
});
