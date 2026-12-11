import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { exampleDecember10 } from '../domain/example';
import { addBooking } from '../domain/actions';
import Dexie from 'dexie';
import { balances, mainAccount } from '../domain/ledger';
import { DEFAULT_ACCOUNT_ID } from '../domain/upgrade';
import { deleteAll, HaushalterDB, loadAndUpgrade, loadHousehold, replaceAll, saveChanges, DB_NAME } from './db';

describe('database', () => {
  it('is called haushalter', () => {
    expect(DB_NAME).toBe('haushalter');
    expect(new HaushalterDB().name).toBe('haushalter');
  });

  it('stores and loads the whole household', async () => {
    const db = new HaushalterDB('t1');
    const h = exampleDecember10();
    await saveChanges(db, undefined, h);
    const loaded = await loadHousehold(db);
    expect(loaded!.bookings.length).toBe(h.bookings.length);
    expect(new Set(loaded!.bookings.map((b) => b.id))).toEqual(new Set(h.bookings.map((b) => b.id)));
    expect(loaded!.settings).toEqual(h.settings);
  });

  it('writes only what changed, and deletes what is gone', async () => {
    const db = new HaushalterDB('t2');
    const h0 = exampleDecember10();
    await saveChanges(db, undefined, h0);
    const pot = h0.pots.find((p) => p.name === 'Haushalt')!;
    const h1 = addBooking(h0, { date: '2026-12-10', amount: 500, kind: 'expense', till: 'cash', potId: pot.id }, 'x');
    await saveChanges(db, h0, h1);
    expect(await db.bookings.count()).toBe(h0.bookings.length + 1);
    const h2 = { ...h1, bookings: h1.bookings.slice(0, -1) };
    await saveChanges(db, h1, h2);
    expect(await db.bookings.count()).toBe(h0.bookings.length);
  });

  it('replaces and deletes everything', async () => {
    const db = new HaushalterDB('t3');
    const h = exampleDecember10();
    await replaceAll(db, h);
    expect(await db.months.count()).toBe(h.months.length);
    await deleteAll(db);
    expect(await loadHousehold(db)).toBeUndefined();
  });

  it('brings a database of 0.4 (one account, no table of accounts) up to date on loading', async () => {
    const h = exampleDecember10();
    const main = mainAccount(h)!;
    // Written as 0.4 wrote it: database version 1.
    const old = new Dexie('t-legacy');
    old.version(1).stores({ settings: 'id', pots: 'id', fixedCosts: 'id', months: 'id', bookings: 'id, month, date', savings: 'id, potId, month' });
    await old.table('settings').put({ ...h.settings, opening: { account: main.opening, cash: h.settings.opening.cash } });
    await old.table('pots').bulkPut(h.pots);
    await old.table('fixedCosts').bulkPut(h.fixedCosts);
    await old.table('bookings').bulkPut(h.bookings.map(({ accountId: _, ...b }) => b));
    await old.table('savings').bulkPut(h.savings);
    await old
      .table('months')
      .bulkPut(h.months.map((m) => (m.closing ? { ...m, closing: { ...m.closing, actual: { account: m.closing.actual.accounts[main.id], cash: m.closing.actual.cash } } } : m)));
    old.close();

    const db = new HaushalterDB('t-legacy');
    const loaded = (await loadAndUpgrade(db))!;
    expect(loaded.accounts.map((a) => a.id)).toEqual([DEFAULT_ACCOUNT_ID]);
    expect(balances(loaded).total).toBe(balances(h).total);
    // Written back: the next load finds it as it is now.
    const again = (await loadHousehold(db))!;
    expect(again.accounts).toHaveLength(1);
    expect(again.settings.opening).toEqual({ cash: h.settings.opening.cash });
    expect(again.bookings.every((b) => b.till !== 'account' || b.accountId === DEFAULT_ACCOUNT_ID)).toBe(true);
  });
});
