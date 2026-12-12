import { describe, expect, it } from 'vitest';
import { tileSpans } from './tiles';

describe('tile grid', () => {
  it('fills full rows as they are', () => {
    expect(tileSpans([false, false, false, false], 2)).toEqual([1, 1, 1, 1]);
    expect(tileSpans([false, false, false, false, false, false], 3)).toEqual([1, 1, 1, 1, 1, 1]);
  });
  it('stretches the last tile so no row has a gap', () => {
    expect(tileSpans([false, false, false], 2)).toEqual([1, 1, 2]);
    expect(tileSpans(Array(8).fill(false), 3)).toEqual([1, 1, 1, 1, 1, 1, 1, 2]);
    expect(tileSpans(Array(7).fill(false), 3)).toEqual([1, 1, 1, 1, 1, 1, 3]);
  });
  it('gives a wide tile two places, the whole row in two columns', () => {
    expect(tileSpans([false, false, false, false, false, false, false, true], 3)).toEqual([1, 1, 1, 1, 1, 1, 1, 2]);
    expect(tileSpans([true, false, false, false], 2)).toEqual([2, 1, 1, 2]);
  });
  it('stretches the tile before a wide one that does not fit', () => {
    // Row 1: a, b, then the wide c does not fit: b takes the rest.
    expect(tileSpans([false, false, true, false], 3)).toEqual([1, 2, 2, 1]);
  });
});

import { RuleError, setPotTile } from '../../domain/actions';
import { exampleDecember10 } from '../../domain/example';

describe('pinning a pot to Heute', () => {
  it('unpins and pins again, wide or narrow', () => {
    const h = exampleDecember10();
    const id = h.pots.find((p) => p.name === 'Haushalt')!.id;
    const off = setPotTile(h, id, { pinned: false, wide: false });
    expect(off.pots.find((p) => p.id === id)).toMatchObject({ unpinned: true });
    const back = setPotTile(off, id, { pinned: true, wide: true });
    const pot = back.pots.find((p) => p.id === id)!;
    expect(pot.unpinned).toBeUndefined();
    expect(pot.wide).toBe(true);
  });
  it('is for running pots and savings goals, not for the reserve', () => {
    const h = exampleDecember10();
    const goal = h.pots.find((p) => p.kind === 'goal')!;
    expect(setPotTile(h, goal.id, { pinned: false, wide: true }).pots.find((p) => p.id === goal.id)).toMatchObject({ unpinned: true, wide: true });
    const reserve = h.pots.find((p) => p.kind === 'reserve')!;
    expect(() => setPotTile(h, reserve.id, { pinned: false, wide: false })).toThrow(RuleError);
  });
});

import { reorderPots } from '../../domain/actions';
import { monthlyPots } from '../../domain/ledger';

describe('arranging the tiles', () => {
  it('puts the pots in the new order and leaves the others where they are', () => {
    const h = exampleDecember10();
    const before = monthlyPots(h).map((p) => p.name);
    const ids = monthlyPots(h).map((p) => p.id);
    const moved = reorderPots(h, [ids[2]!, ids[0]!, ids[1]!]);
    expect(monthlyPots(moved).map((p) => p.name)).toEqual([before[2], before[0], before[1], ...before.slice(3)]);
    expect(moved.pots.filter((p) => p.kind !== 'monthly')).toEqual(h.pots.filter((p) => p.kind !== 'monthly'));
  });
});
