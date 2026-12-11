import { useState } from 'react';
import { downloadText } from '../../app/files';
import { useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { formatNumeric, monthLong, monthNameShort } from '../../domain/dates';
import { givenInYear } from '../../domain/ledger';
import { formatEuro, formatEuroWhole, sum } from '../../domain/money';
import { givingCsv, givingYears, review, type ReviewRange } from '../../domain/review';
import { Bar, Seg } from '../../ui/bits';
import { PageHead } from '../../ui/PageHeader';

const RANGES = [
  { value: '3', label: '3 Monate' },
  { value: '6', label: '6 Monate' },
  { value: 'year', label: 'Jahr' },
] as const;

export function ReviewPage() {
  const h = useHousehold();
  const today = useToday();
  const [range, setRange] = useState<ReviewRange>('3');
  const r = review(h, range);
  const years = givingYears(h);
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState<number>(years.includes(thisYear) ? thisYear : (years[0] ?? thisYear));
  const given = givenInYear(h, year);
  const max = Math.max(1, ...r.totals.map((t) => t.spent));
  const anyOver = r.rows.some((row) => row.cells.some((c) => c.over));
  const span = r.months.length ? `${monthLong(r.months[0]!.id)} bis ${monthLong(r.months.at(-1)!.id)}` : '';

  // Written in the planning assistant; newest first.
  const thanks = h.months.filter((m) => m.thanks).sort((a, b) => b.id.localeCompare(a.id));
  return (
    <>
      <PageHead title="Rückblick" line="Was die Töpfe gebraucht haben" back={{ to: '/mehr', label: 'Mehr' }} />
      <Seg label="Zeitraum" value={range} options={RANGES} onChange={setRange} full />

      {r.months.length === 0 ? (
        <p className="hint">Der Rückblick zählt nur abgeschlossene Monate. Sobald der erste abgeschlossen ist, steht er hier.</p>
      ) : (
        <>
          <p className="footnote">
            {r.months.length === 1 ? `${monthLong(r.months[0]!.id)}, ` : `${span}, `}
            nur abgeschlossene Monate.
          </p>
          <section className="card">
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Topf</th>
                    {r.months.map((m) => (
                      <th key={m.id} scope="col">
                        {monthNameShort(m.id)}
                      </th>
                    ))}
                    <th scope="col">Ø</th>
                  </tr>
                </thead>
                <tbody>
                  {r.rows.map((row) => (
                    <tr key={row.pot.id}>
                      <td>{row.pot.name}</td>
                      {row.cells.map((c) => (
                        <td key={c.month} className={c.over ? 'over' : undefined}>
                          {formatEuroWhole(c.spent)}
                          {c.over && <span aria-label="über dem Plan">*</span>}
                        </td>
                      ))}
                      <td>
                        <b>{formatEuroWhole(row.average)}</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {anyOver && <p className="footnote">* mehr gebraucht, als in diesem Monat im Topf war</p>}
          </section>

          <h2>Alle Töpfe zusammen</h2>
          <section className="card">
            {r.totals.map((t) => (
              <div key={t.month} className="hbar-row">
                <span>{monthNameShort(t.month)}</span>
                <Bar value={t.spent} max={max} />
                <span className="num">{formatEuroWhole(t.spent)}</span>
              </div>
            ))}
            <div className="kv total">
              <span>Im Durchschnitt</span>
              <span className="num">{formatEuroWhole(r.average)}</span>
            </div>
          </section>
        </>
      )}

      <div className="section-head">
        <h2>Gegeben im Jahr</h2>
        {years.length > 1 && (
          <select className="input compact-select" aria-label="Jahr" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        )}
      </div>
      <section className="card" aria-label={`Gegeben ${year}`}>
        <div className="label-caps">Gegeben {year}</div>
        <div className="big-sum">{formatEuro(sum(given.map((b) => b.amount)))}</div>
        {given.length === 0 && <p className="list-empty">In diesem Jahr ist noch nichts als gegeben eingetragen.</p>}
        {given.map((b) => (
          <div key={b.id} className="kv">
            <span>
              {formatNumeric(b.date)}
              {b.note ? ` · ${b.note}` : ''}
            </span>
            <span className="num">{formatEuro(b.amount)}</span>
          </div>
        ))}
        {given.length > 0 && (
          <>
            <button
              type="button"
              className="btn wide"
              style={{ marginTop: 12 }}
              onClick={() => downloadText(`Spenden-${year}.csv`, `﻿${givingCsv(h, year)}`, 'text/csv')}
            >
              Spendenliste {year} herunterladen
            </button>
            <p className="footnote">Eine Liste mit Datum, Betrag und Empfänger, zum Abgleich mit den Zuwendungsbestätigungen für die Steuererklärung.</p>
          </>
        )}
      </section>

      {thanks.length > 0 && (
        <section className="card" aria-labelledby="thanks-head">
          <h2 id="thanks-head">Wofür ich gedankt habe</h2>
          {thanks.map((m) => (
            <div key={m.id} className="thanks-item">
              <div className="label-caps">{monthLong(m.id)}</div>
              <p>{m.thanks}</p>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
