import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { exampleDecember10 } from '../domain/example';
import { addBooking } from '../domain/actions';
import { deleteAll, HaushalterDB, loadHousehold, replaceAll, saveChanges, DB_NAME } from './db';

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
});
