/**
 * The grid of pot tiles on Heute: how many places each tile takes. A wide
 * tile takes two (in two columns: the whole row). No row is left with a
 * gap: when the next tile does not fit, or the tiles end, the last tile of
 * the row is stretched to the end of it.
 */
export function tileSpans(wide: readonly boolean[], columns: number): number[] {
  const spans: number[] = [];
  let used = 0;
  wide.forEach((w, i) => {
    const span = Math.min(w ? 2 : 1, columns);
    if (used + span > columns) {
      spans[i - 1]! += columns - used;
      used = 0;
    }
    spans.push(span);
    used = (used + span) % columns;
  });
  if (used > 0) spans[spans.length - 1]! += columns - used;
  return spans;
}

/** Up to four tiles stand two to a row, from five on three to a row and lower. */
export function tileColumns(count: number): number {
  return count > 4 ? 3 : 2;
}
