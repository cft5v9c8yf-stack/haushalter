/**
 * Brings data of an older version up to date, on loading from the device and
 * from a backup. Nothing is lost: entries stay as they were and only gain what
 * the newer version expects. Running it twice changes nothing.
 *
 * 0.5.0 (several accounts): the one account becomes "Girokonto". Its opening
 * balance moves from the settings to the account, and every booking on the
 * account names it.
 *
 * 0.12.0 (tags): what was written under "Wofür" for an expense or refund from
 * a pot becomes its tags ("Aldi, Brot" two tags).
 *
 * 0.15.6 (cash book): the day of the setup and the day each account was taken
 * up are kept, and the bookings the setup made for the time before it are
 * marked `setup`. They are found by their creation time, which the setup gave
 * to everything it made.
 */
import { dayOfTimestamp, firstDay } from './dates';
import type { Account, Booking, Household, Month } from './model';
import { SETUP_NOTE, isTaggable, normalizeTags, noteToTags } from './tags';

export const DEFAULT_ACCOUNT_ID = 'girokonto';

type Legacy = Omit<Household, 'accounts' | 'settings'> & {
  accounts?: Account[];
  settings: Household['settings'] & { opening: { cash: number; account?: number } };
};

export function upgradeHousehold(data: Legacy | Household): { household: Household; changed: boolean } {
  const first = upgradeAccounts(data);
  const second = upgradeTags(first.household);
  const third = upgradeOpening(second.household);
  return { household: third.household, changed: first.changed || second.changed || third.changed };
}

/** 0.15.6: when the books opened, and which bookings the setup made. */
function upgradeOpening(h: Household): { household: Household; changed: boolean } {
  if (!h.settings.setupDone) return { household: h, changed: false };
  const madeBySetup = (createdAt: string) => createdAt === h.settings.createdAt;
  // Only data from before 0.15.6 lacks the day of the setup; newer data has it, and its bookings are left alone.
  if (h.settings.openedOn && h.accounts.every((a) => a.openedOn)) return { household: h, changed: false };

  const fromSetup = h.bookings.find((b) => madeBySetup(b.createdAt) && b.note === SETUP_NOTE)?.date ?? h.savings.find((s) => s.source === 'start')?.date;
  const legacy = !h.settings.openedOn;
  const firstMonth = [...h.months.map((m) => m.id)].sort()[0];
  const openedOn = h.settings.openedOn ?? fromSetup ?? dayOfTimestamp(h.settings.createdAt) ?? (firstMonth ? firstDay(firstMonth) : '2000-01-01');
  const settings = legacy ? { ...h.settings, openedOn } : h.settings;
  const accounts = h.accounts.map((a): Account => (a.openedOn ? a : { ...a, openedOn: madeBySetup(a.createdAt) ? openedOn : (dayOfTimestamp(a.createdAt) ?? openedOn) }));
  const bySetup = (b: Booking) => legacy && madeBySetup(b.createdAt) && b.kind === 'expense' && b.till === 'account' && b.date <= openedOn;
  const bookings = h.bookings.map((b): Booking => (bySetup(b) ? { ...b, setup: true } : b));
  return { household: { ...h, settings, accounts, bookings }, changed: true };
}

/** 0.12.0: the note of an expense or refund from a pot becomes its tags. */
function upgradeTags(h: Household): { household: Household; changed: boolean } {
  const old = (b: Booking) => isTaggable(b) && b.note !== undefined;
  if (!h.bookings.some(old)) return { household: h, changed: false };
  const bookings = h.bookings.map((b): Booking => {
    if (!old(b)) return b;
    const { note, ...rest } = b;
    const tags = normalizeTags([...(rest.tags ?? []), ...noteToTags(note!)]);
    return tags.length ? { ...rest, tags } : rest;
  });
  return { household: { ...h, bookings }, changed: true };
}

function upgradeAccounts(data: Legacy | Household): { household: Household; changed: boolean } {
  const h = data as Legacy;
  const legacyOpening = h.settings.opening.account;
  const needsAccount = !h.accounts || (h.accounts.length === 0 && (h.settings.setupDone || legacyOpening !== undefined));
  const needsBookings = h.bookings.some((b) => !b.accountId && (b.till === 'account' || b.kind === 'withdrawal'));
  const needsClosing = h.months.some((m) => m.closing && !('accounts' in m.closing.actual));
  if (!needsAccount && !needsBookings && !needsClosing && legacyOpening === undefined)
    return { household: h as Household, changed: false };

  let accounts = h.accounts ?? [];
  if (accounts.length === 0 && (h.settings.setupDone || legacyOpening !== undefined))
    accounts = [{ id: DEFAULT_ACCOUNT_ID, name: 'Girokonto', order: 1, opening: legacyOpening ?? 0, createdAt: h.settings.createdAt }];
  const main = [...accounts].sort((a, b) => a.order - b.order)[0]?.id;

  const settings = { ...h.settings, opening: { cash: h.settings.opening.cash } };
  const bookings = h.bookings.map((b): Booking => (!b.accountId && main && (b.till === 'account' || b.kind === 'withdrawal') ? { ...b, accountId: main } : b));
  const months = h.months.map((m): Month => {
    if (!m.closing || 'accounts' in m.closing.actual) return m;
    const old = m.closing.actual as unknown as { account: number; cash: number };
    return { ...m, closing: { ...m.closing, actual: { accounts: main ? { [main]: old.account } : {}, cash: old.cash } } };
  });
  return { household: { ...h, settings, accounts, bookings, months }, changed: true };
}
