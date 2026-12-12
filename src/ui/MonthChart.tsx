import { useState } from 'react';
import { monthLong, monthNameShort, type MonthId } from '../domain/dates';
import { formatEuro, formatEuroWhole, type Cents } from '../domain/money';

/** The size the chart is drawn at; it scales with the card. */
const W = 340;
const H = 200;
const PAD = { left: 44, right: 6, top: 24, bottom: 24 };
/** Columns are never thicker than this (px). */
const COLUMN_MAX = 24;

/** A clean top for the axis: 1, 2, 2.5 or 5 times a power of ten, in about four steps. */
export function niceSteps(max: Cents): { step: Cents; top: Cents } {
  if (max <= 0) return { step: 100_00, top: 100_00 };
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  // Whole euros on the axis.
  const euroStep = Math.max(100, Math.ceil(step / 100) * 100);
  return { step: euroStep, top: Math.ceil(max / euroStep) * euroStep };
}

/**
 * What went out month by month: a column for each month, the months from left
 * to right, the amounts upwards; the tops joined by a line. One series, so no
 * legend. A tap (or the keyboard) on a month says its amount above the chart;
 * the highest month carries its amount on its top.
 */
export function MonthChart({ months, label }: { months: readonly { month: MonthId; spent: Cents }[]; label: string }) {
  const [chosen, setChosen] = useState<MonthId | null>(null);
  const values = months.map((m) => Math.max(0, m.spent));
  const { step, top } = niceSteps(Math.max(...values));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const band = plotW / months.length;
  const col = Math.min(COLUMN_MAX, band * 0.56);
  const x = (i: number) => PAD.left + band * i + band / 2;
  const y = (v: Cents) => PAD.top + plotH - (v / top) * plotH;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const peak = values.indexOf(Math.max(...values));
  const name = (m: MonthId) => (months.length > 8 ? monthNameShort(m).slice(0, 1) : monthNameShort(m));
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const picked = months.find((m) => m.month === chosen);

  // A column with a rounded top (4px) and a square foot on the baseline.
  const column = (i: number, v: Cents) => {
    const h = (v / top) * plotH;
    if (h <= 0) return null;
    const r = Math.min(4, h, col / 2);
    const l = x(i) - col / 2;
    const b = PAD.top + plotH;
    return `M${l},${b} V${b - h + r} Q${l},${b - h} ${l + r},${b - h} H${l + col - r} Q${l + col},${b - h} ${l + col},${b - h + r} V${b} Z`;
  };

  return (
    <div className="month-chart">
      <p className="month-chart-readout" aria-live="polite">
        {picked ? (
          <>
            <b className="num">{formatEuro(picked.spent)}</b> im {monthLong(picked.month)}
          </>
        ) : (
          'Tipp auf einen Monat für seinen Betrag.'
        )}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={label} className={chosen ? 'has-chosen' : undefined}>
        {ticks.map((t) => (
          <g key={t} className="month-chart-grid">
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text x={PAD.left - 6} y={y(t)} dy="0.35em" textAnchor="end">
              {formatEuroWhole(t)}
            </text>
          </g>
        ))}
        {values.map((v, i) => {
          const d = column(i, v);
          return d ? <path key={months[i]!.month} className={`month-chart-col${chosen === months[i]!.month ? ' is-chosen' : ''}`} d={d} /> : null;
        })}
        {months.length > 1 && <path className="month-chart-line" d={line} />}
        {values.map((v, i) => (
          <circle key={months[i]!.month} className="month-chart-dot" cx={x(i)} cy={y(v)} r={4} />
        ))}
        {values[peak]! > 0 && (
          <text className="month-chart-peak" x={x(peak)} y={y(values[peak]!) - 10} textAnchor="middle">
            {formatEuroWhole(values[peak]!)}
          </text>
        )}
        {months.map((m, i) => (
          <text key={m.month} className="month-chart-month" x={x(i)} y={H - 6} textAnchor="middle">
            {name(m.month)}
          </text>
        ))}
        {months.map((m, i) => (
          <rect
            key={m.month}
            className="month-chart-hit"
            x={PAD.left + band * i}
            y={0}
            width={band}
            height={H}
            tabIndex={0}
            role="button"
            aria-pressed={chosen === m.month}
            aria-label={`${monthLong(m.month)}: ${formatEuro(m.spent)}`}
            onClick={() => setChosen((c) => (c === m.month ? null : m.month))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setChosen((c) => (c === m.month ? null : m.month));
              }
            }}
          />
        ))}
      </svg>
    </div>
  );
}
