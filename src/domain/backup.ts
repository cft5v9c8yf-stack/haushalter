/**
 * The backup file: everything, as JSON. The name of the format is never
 * changed (CLAUDE.md), or older backups could no longer be loaded.
 */
import type { Household } from './model';
import { upgradeHousehold } from './upgrade';

export const BACKUP_FORMAT = 'haushalter';
/**
 * 1: up to 0.4 (one account). 2: from 0.5.0 (several accounts). 3: from 0.12.0
 * (tags and evaluations). Older versions are brought up to date on loading.
 */
export const BACKUP_VERSION = 3;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  appVersion: string;
  data: Household;
}

export function makeBackup(h: Household, now: string, appVersion: string): Backup {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now, appVersion, data: h };
}

export class BackupError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v);

/** Reads a backup file; throws a BackupError with a sentence for the user when it is not one. */
export function readBackup(text: string): Household {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('Die Datei ist keine Sicherung von Haushalter.');
  }
  if (!isObj(raw) || raw.format !== BACKUP_FORMAT) throw new BackupError('Die Datei ist keine Sicherung von Haushalter.');
  if (!isInt(raw.version) || (raw.version as number) > BACKUP_VERSION)
    throw new BackupError('Diese Sicherung stammt aus einer neueren Fassung. Aktualisiere zuerst die App.');
  const d = raw.data;
  if (!isObj(d) || !isObj(d.settings)) throw new BackupError('Die Sicherung ist unvollständig.');
  for (const key of ['pots', 'fixedCosts', 'months', 'bookings', 'savings'] as const)
    if (!Array.isArray(d[key])) throw new BackupError('Die Sicherung ist unvollständig.');
  const s = d.settings as Record<string, unknown>;
  const v1 = (raw.version as number) < 2;
  if (s.id !== 'me' || !isObj(s.opening) || !isInt(s.opening.cash) || (v1 && !isInt(s.opening.account)))
    throw new BackupError('Die Sicherung ist unvollständig.');
  if (!v1 && !Array.isArray(d.accounts)) throw new BackupError('Die Sicherung ist unvollständig.');
  for (const a of (d.accounts ?? []) as unknown[])
    if (!isObj(a) || typeof a.id !== 'string' || typeof a.name !== 'string' || !isInt(a.opening) || typeof a.order !== 'number')
      throw new BackupError('Ein Konto der Sicherung ist beschädigt.');
  for (const b of d.bookings as unknown[]) {
    if (!isObj(b) || typeof b.id !== 'string' || !isInt(b.amount) || typeof b.month !== 'string' || typeof b.date !== 'string')
      throw new BackupError('Ein Eintrag der Sicherung ist beschädigt.');
    if (!['expense', 'income', 'refund', 'withdrawal', 'transfer'].includes(b.kind as string) || !['account', 'cash'].includes(b.till as string))
      throw new BackupError('Ein Eintrag der Sicherung ist beschädigt.');
    if (b.kind === 'transfer' && (typeof b.accountId !== 'string' || typeof b.toAccountId !== 'string'))
      throw new BackupError('Ein Eintrag der Sicherung ist beschädigt.');
    if (b.kind === 'refund' && typeof b.potId !== 'string') throw new BackupError('Ein Eintrag der Sicherung ist beschädigt.');
    if (b.tags !== undefined && !(Array.isArray(b.tags) && b.tags.every((t) => typeof t === 'string')))
      throw new BackupError('Ein Eintrag der Sicherung ist beschädigt.');
  }
  if (s.evaluations !== undefined) {
    if (!Array.isArray(s.evaluations)) throw new BackupError('Eine Auswertung der Sicherung ist beschädigt.');
    for (const e of s.evaluations as unknown[])
      if (!isObj(e) || typeof e.id !== 'string' || typeof e.name !== 'string' || !Array.isArray(e.tags) || !isObj(e.period) || typeof e.period.kind !== 'string')
        throw new BackupError('Eine Auswertung der Sicherung ist beschädigt.');
  }
  for (const m of d.months as unknown[])
    if (!isObj(m) || typeof m.id !== 'string' || !['open', 'closed'].includes(m.status as string) || !isInt(m.giving))
      throw new BackupError('Ein Monat der Sicherung ist beschädigt.');
  for (const p of d.pots as unknown[])
    if (!isObj(p) || typeof p.id !== 'string' || typeof p.name !== 'string' || !['monthly', 'goal', 'reserve'].includes(p.kind as string))
      throw new BackupError('Ein Topf der Sicherung ist beschädigt.');
  for (const sv of d.savings as unknown[])
    if (!isObj(sv) || typeof sv.id !== 'string' || typeof sv.potId !== 'string' || !isInt(sv.amount))
      throw new BackupError('Ein Sparbetrag der Sicherung ist beschädigt.');
  for (const f of d.fixedCosts as unknown[])
    if (!isObj(f) || typeof f.id !== 'string' || !isInt(f.amount)) throw new BackupError('Eine feste Ausgabe der Sicherung ist beschädigt.');
  if ((d.months as { status: string }[]).filter((m) => m.status === 'open').length > 1)
    throw new BackupError('In der Sicherung sind zwei Monate zugleich offen.');
  return upgradeHousehold(d as unknown as Household).household;
}
