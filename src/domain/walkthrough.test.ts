/**
 * Findings of the walk through the app from an empty device (0.15.4), as rules.
 */
import { describe, expect, it } from 'vitest';
import { putAside } from './actions';
import { exampleDecemberEnd, potId } from './example';
import { balances, openMonth, perWeek, potRest } from './ledger';
import { euro } from './money';
import { closeFrom, closeMonth, draftPlan, previewClose } from './monthFlow';
import { setupHousehold } from './setup';
import { isSetupBooking, SETUP_NOTE, suggestTags, tagUses } from './tags';

const NOW = '2026-12-31T15:00:00Z';
const asIs = (h: ReturnType<typeof exampleDecemberEnd>) => {
  const b = balances(h);
  return { accounts: b.accounts, cash: b.cash };
};

describe('putting aside out of a pot', () => {
  it('takes only what is still in the pot', () => {
    const h = exampleDecemberEnd();
    const haushalt = potId(h, 'Haushalt');
    const rest = potRest(h, openMonth(h)!, haushalt);
    expect(rest).toBe(euro(41));
    expect(() => putAside(h, { potId: potId(h, 'Rücklage'), amount: rest + 1, from: haushalt, date: '2026-12-31' }, NOW)).toThrow(
      'nicht mehr so viel',
    );
  });

  it('is meant once: the next plan starts from the plan and rate as released', () => {
    let h = exampleDecemberEnd();
    const haushalt = potId(h, 'Haushalt');
    const reserve = potId(h, 'Rücklage');
    h = putAside(h, { potId: reserve, amount: euro(20), from: haushalt, date: '2026-12-31' }, NOW);
    expect(openMonth(h)!.plans[haushalt]).toBe(euro(130));
    expect(h.savings.at(-1)!.fromPotId).toBe(haushalt);
    h = closeMonth(h, { actual: asIs(h), leftovers: {}, date: '2026-12-31' }, NOW);
    const draft = draftPlan(h)!;
    expect(draft.plans[haushalt]).toBe(euro(150));
    expect(draft.rates[reserve]).toBe(0);
  });
});

describe('closing a month', () => {
  it('is possible in its last five days', () => {
    expect(closeFrom('2026-12')).toBe('2026-12-27');
    expect(closeFrom('2027-02')).toBe('2027-02-24');
    expect(closeFrom('2027-04')).toBe('2027-04-26');
  });

  it('says from when, before that, and refuses', () => {
    const h = exampleDecemberEnd();
    const early = previewClose(h, { actual: asIs(h), leftovers: {}, date: '2026-12-26' });
    expect(early.tooEarly).toBe(true);
    expect(early.blockers[0]).toBe('Abschließen kannst du ab dem 27. Dezember.');
    expect(() => closeMonth(h, { actual: asIs(h), leftovers: {}, date: '2026-12-26' }, NOW)).toThrow('ab dem 27. Dezember');
    const inTime = previewClose(h, { actual: asIs(h), leftovers: {}, date: '2026-12-27' });
    expect(inTime.tooEarly).toBe(false);
    expect(inTime.blockers).toEqual([]);
  });
});

describe('per week in the last week of the month', () => {
  it('is never more than the rest', () => {
    expect(perWeek(euro(108.75), '2026-12-31')).toBe(euro(108.75));
    expect(perWeek(euro(70), '2026-12-25')).toBe(euro(70));
    expect(perWeek(euro(70), '2026-12-24')).toBe(euro(61));
  });
});

describe('what the setup books as spent before it', () => {
  const h = setupHousehold(
    {
      today: '2026-12-12',
      giving: 0,
      givenThisMonth: true,
      fixed: [],
      pots: [
        { name: 'Lebensmittel', plan: euro(600), spent: euro(380) },
        { name: 'Unvorhergesehenes', plan: euro(100), spent: 0, buffer: true },
      ],
      savings: [],
      accounts: [{ name: 'Girokonto', balance: euro(2400) }],
      cash: 0,
    },
    NOW,
  );

  it('is known as such, in the old and the new form', () => {
    const b = h.bookings.find((x) => x.potId);
    expect(b && isSetupBooking(b)).toBe(true);
    expect(isSetupBooking({ ...b!, note: undefined, tags: [SETUP_NOTE] })).toBe(true);
    expect(isSetupBooking({ ...b!, note: undefined, tags: ['Aldi'] })).toBe(false);
  });

  it('is no tag to offer', () => {
    const tagged = { ...h, bookings: h.bookings.map((b) => (isSetupBooking(b) ? { ...b, note: undefined, tags: [SETUP_NOTE] } : b)) };
    expect(tagUses(tagged)).toEqual([]);
    expect(suggestTags(tagged, '', [], potId(tagged, 'Lebensmittel'))).toEqual([]);
    expect(suggestTags(tagged, 'Bis', [])).toEqual([]);
  });
});
