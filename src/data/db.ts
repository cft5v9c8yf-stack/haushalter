/**
 * IndexedDB (Dexie). Only this module and the store talk to the database.
 * The name "haushalter" is never changed (CLAUDE.md): the app would no longer
 * find the entries.
 */
import Dexie, { type Table } from 'dexie';
import type { Booking, FixedCost, Household, Month, Pot, SavingsMove, Settings } from '../domain/model';

export const DB_NAME = 'haushalter';

export class HaushalterDB extends Dexie {
  settings!: Table<Settings, string>;
  pots!: Table<Pot, string>;
  fixedCosts!: Table<FixedCost, string>;
  months!: Table<Month, string>;
  bookings!: Table<Booking, string>;
  savings!: Table<SavingsMove, string>;

  constructor(name = DB_NAME) {
    super(name);
    this.version(1).stores({
      settings: 'id',
      pots: 'id',
      fixedCosts: 'id',
      months: 'id',
      bookings: 'id, month, date',
      savings: 'id, potId, month',
    });
  }
}

export const TABLES = ['pots', 'fixedCosts', 'months', 'bookings', 'savings'] as const;
type ListTable = (typeof TABLES)[number];

export async function loadHousehold(db: HaushalterDB): Promise<Household | undefined> {
  return db.transaction('r', [db.settings, ...TABLES.map((t) => db[t])], async () => {
    const settings = await db.settings.get('me');
    if (!settings) return undefined;
    const [pots, fixedCosts, months, bookings, savings] = await Promise.all([
      db.pots.toArray(),
      db.fixedCosts.toArray(),
      db.months.toArray(),
      db.bookings.toArray(),
      db.savings.toArray(),
    ]);
    return { settings, pots, fixedCosts, months, bookings, savings };
  });
}

/**
 * Writes what changed between two states in one transaction: rows that are
 * new or not the same object as before are put, rows that are gone deleted.
 * Either all of it is written or nothing.
 */
export async function saveChanges(db: HaushalterDB, before: Household | undefined, after: Household): Promise<void> {
  await db.transaction('rw', [db.settings, ...TABLES.map((t) => db[t])], async () => {
    if (!before || before.settings !== after.settings) await db.settings.put(after.settings);
    for (const t of TABLES) {
      const old = new Map((before?.[t] ?? []).map((r: { id: string }) => [r.id, r]));
      const rows = after[t] as { id: string }[];
      const put = rows.filter((r) => old.get(r.id) !== r);
      const keep = new Set(rows.map((r) => r.id));
      const del = [...old.keys()].filter((id) => !keep.has(id));
      const table = db[t as ListTable] as unknown as Table<{ id: string }, string>;
      if (put.length) await table.bulkPut(put);
      if (del.length) await table.bulkDelete(del);
    }
  });
}

/** Replaces everything (loading a backup). */
export async function replaceAll(db: HaushalterDB, h: Household): Promise<void> {
  await db.transaction('rw', [db.settings, ...TABLES.map((t) => db[t])], async () => {
    await db.settings.clear();
    for (const t of TABLES) await db[t].clear();
    await saveChanges(db, undefined, h);
  });
}

/** Deletes everything on this device. */
export async function deleteAll(db: HaushalterDB): Promise<void> {
  await db.transaction('rw', [db.settings, ...TABLES.map((t) => db[t])], async () => {
    await db.settings.clear();
    for (const t of TABLES) await db[t].clear();
  });
}
