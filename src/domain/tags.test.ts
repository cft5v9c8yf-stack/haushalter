import { describe, expect, it } from 'vitest';
import { addBooking, updateBooking } from './actions';
import { makeBackup, readBackup, BACKUP_VERSION } from './backup';
import { exampleDecember10, potId } from './example';
import type { Booking, Household } from './model';
import { euro } from './money';
import { cleanTag, normalizeTags, noteToTags, suggestTags, tagUses } from './tags';
import { upgradeHousehold } from './upgrade';

describe('tags', () => {
  it('are tidied: spaces, case, the spelling used before', () => {
    expect(cleanTag('  Aldi   Süd ')).toBe('Aldi Süd');
    expect(normalizeTags(['aldi', ' ', 'Brot', 'ALDI'], ['Aldi'])).toEqual(['Aldi', 'Brot']);
    expect(noteToTags('Aldi, Brot; Milch')).toEqual(['Aldi', 'Brot', 'Milch']);
  });

  it('come with an expense and keep the spelling used before', () => {
    const h0 = exampleDecember10();
    const h = addBooking(h0, { date: '2026-12-10', amount: euro(12), kind: 'expense', till: 'cash', potId: potId(h0, 'Lebensmittel'), tags: ['aldi', 'Brot', ''] }, 'n');
    expect(h.bookings.at(-1)!.tags).toEqual(['Aldi', 'Brot']);
    expect(h.bookings.at(-1)!.note).toBeUndefined();
  });

  it('are dropped when the expense becomes an income', () => {
    const h0 = exampleDecember10();
    const id = h0.bookings.find((b) => b.tags?.includes('Rewe'))!.id;
    const h = updateBooking(h0, id, { date: '2026-12-05', amount: euro(10), kind: 'income', till: 'cash', note: 'Flohmarkt' });
    const b = h.bookings.find((x) => x.id === id)!;
    expect([b.tags, b.note]).toEqual([undefined, 'Flohmarkt']);
  });

  it('are suggested: what begins with the text first, without text the most used with the pot', () => {
    const h0 = exampleDecember10();
    expect(tagUses(h0)[0]).toEqual({ tag: 'Aldi', count: 2 });
    expect(suggestTags(h0, 'al', [])).toEqual(['Aldi', 'Aral']);
    expect(suggestTags(h0, 'markt', [])).toEqual(['Wochenmarkt']);
    expect(suggestTags(h0, '', ['Aldi'], potId(h0, 'Tanken')).slice(0, 2)).toEqual(['Aral', 'Shell']);
    expect(suggestTags(h0, 'aldi', [])).toEqual([]);
  });
});

describe('notes of older versions', () => {
  const older = (): Household => {
    const h = exampleDecember10();
    // As 0.11 kept it: what was written under "Wofür" as a note.
    return { ...h, bookings: h.bookings.map((b): Booking => (b.tags ? { ...b, tags: undefined, note: b.tags.join(', ') } : b)) };
  };

  it('become tags; fixed costs, giving and incomes keep theirs; twice changes nothing', () => {
    const old = older();
    const { household, changed } = upgradeHousehold(old);
    expect(changed).toBe(true);
    const big = household.bookings.find((b) => b.tags?.includes('Großeinkauf'))!;
    expect([big.tags, big.note]).toEqual([['Aldi', 'Großeinkauf'], undefined]);
    for (const b of household.bookings.filter((x) => x.fixedCostId || x.giving || x.kind === 'income'))
      expect(b.note).toBe(old.bookings.find((x) => x.id === b.id)!.note);
    expect(upgradeHousehold(household).changed).toBe(false);
  });

  it('in a backup of version 2 become tags on loading', () => {
    const text = JSON.stringify({ ...makeBackup(older(), 'n', '0.11.0'), version: 2 });
    const h = readBackup(text);
    expect(h.bookings.filter((b) => b.tags?.includes('Aldi'))).toHaveLength(2);
  });

  it('a backup of this version keeps tags and saved evaluations', () => {
    const h0 = exampleDecember10();
    const h = { ...h0, settings: { ...h0.settings, evaluations: [{ id: 'e', name: 'Aldi', tags: ['Aldi'], period: { kind: 'year' as const } }] } };
    const back = readBackup(JSON.stringify(makeBackup(h, 'n', '0.12.0')));
    expect(BACKUP_VERSION).toBe(3);
    expect(back).toEqual(h);
    const broken = JSON.parse(JSON.stringify(makeBackup(h, 'n', '0.12.0')));
    broken.data.bookings[0].tags = 'Aldi';
    expect(() => readBackup(JSON.stringify(broken))).toThrow('Ein Eintrag der Sicherung ist beschädigt.');
  });
});
