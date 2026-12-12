/**
 * Tags (0.12.0): what an expense was for, in one or more words ("Aldi",
 * "Geburtstag"). An expense or refund from a pot carries them; fixed costs,
 * giving and adjustments keep the name the app gives them.
 */
import type { Booking, Household } from './model';

export const TAG_MAX = 40;

/** Expense and refund from a pot carry tags; nothing else does. */
export function isTaggable(b: Pick<Booking, 'kind' | 'fixedCostId' | 'giving' | 'adjustment'>): boolean {
  if (b.kind === 'refund') return true;
  return b.kind === 'expense' && !b.fixedCostId && !b.giving && !b.adjustment;
}

/** One tag as it is kept: spaces tidied, not longer than TAG_MAX. */
export function cleanTag(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, TAG_MAX).trim();
}

const key = (t: string) => t.toLocaleLowerCase('de');

/**
 * Tidies a list of tags: empty ones fall away, the same tag counts once
 * (whatever the case), and a tag used before keeps the spelling it had.
 */
export function normalizeTags(list: readonly string[], known: readonly string[] = []): string[] {
  const spelling = new Map(known.map((t) => [key(t), t]));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const t = cleanTag(raw);
    if (!t || seen.has(key(t))) continue;
    seen.add(key(t));
    out.push(spelling.get(key(t)) ?? t);
  }
  return out;
}

/** A note of an older version as tags: "Aldi, Brot" becomes "Aldi" and "Brot". */
export function noteToTags(note: string): string[] {
  return normalizeTags(note.split(/[,;]/));
}

export interface TagUse {
  tag: string;
  count: number;
}

/** Every tag in use, the most used first (then by name). */
/** What the setup books as spent before it, in one entry per pot on the day of the setup. */
export const SETUP_NOTE = 'Bis zur Einrichtung';

/** An entry the setup made for what went out before it (its note became a tag in 0.12.0). */
export function isSetupBooking(b: Booking): boolean {
  return b.note === SETUP_NOTE || (b.tags?.length === 1 && b.tags[0] === SETUP_NOTE);
}

export function tagUses(h: Household, potId?: string): TagUse[] {
  const map = new Map<string, TagUse>();
  for (const b of h.bookings) {
    // The setup's own word is no tag anybody chose (0.15.4).
    if (!b.tags || (potId && b.potId !== potId) || isSetupBooking(b)) continue;
    for (const t of b.tags) {
      const u = map.get(key(t));
      if (u) u.count += 1;
      else map.set(key(t), { tag: t, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'de'));
}

export function knownTags(h: Household): string[] {
  return tagUses(h).map((u) => u.tag);
}

/**
 * Tags to offer while entering. With text typed: those that begin with it,
 * then those that contain it. Without: only the few used most with this pot,
 * so the window stays calm.
 */
export function suggestTags(h: Household, typed: string, chosen: readonly string[], potId?: string, limit = 5): string[] {
  const taken = new Set(chosen.map(key));
  const q = key(cleanTag(typed));
  if (q) {
    const all = tagUses(h).map((u) => u.tag).filter((t) => !taken.has(key(t)));
    const starts = all.filter((t) => key(t).startsWith(q) && key(t) !== q);
    const contains = all.filter((t) => !key(t).startsWith(q) && key(t).includes(q));
    return [...starts, ...contains].slice(0, limit);
  }
  if (!potId) return [];
  return tagUses(h, potId).map((u) => u.tag).filter((t) => !taken.has(key(t))).slice(0, 4);
}

/** Whether a booking carries the tags: any of them, or with `all` every one. */
export function hasTags(b: Booking, tags: readonly string[], all = false): boolean {
  if (!b.tags?.length || tags.length === 0) return false;
  const own = new Set(b.tags.map(key));
  return all ? tags.every((t) => own.has(key(t))) : tags.some((t) => own.has(key(t)));
}

/** The words a booking is known by: its tags, or its note. */
export function bookingLabel(b: Booking): string | undefined {
  return b.tags?.length ? b.tags.join(' · ') : b.note;
}
