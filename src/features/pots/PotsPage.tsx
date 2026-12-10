import { Link } from 'react-router';
import { useHousehold } from '../../data/StoreContext';
import { monthLong, monthName } from '../../domain/dates';
import { lastClosedMonth, openMonth, potBudget, potRest, potsOfMonth, savedTotal, savingsBalance, savingsPots } from '../../domain/ledger';
import type { Household, Pot } from '../../domain/model';
import { formatEuro, formatEuroShort } from '../../domain/money';
import { Bar } from '../../ui/bits';
import { Icon, IconDisc } from '../../ui/Icons';
import { PageHead } from '../../ui/PageHeader';
import { PotLine } from './PotLine';

/** The line under a goal or the reserve. */
export function savingLine(h: Household, pot: Pot): string {
  const rate = openMonth(h)?.rates[pot.id] ?? lastClosedMonth(h)?.rates[pot.id] ?? 0;
  const ratePart = rate > 0 ? ` · ${formatEuroShort(rate)} im Monat` : '';
  if (pot.kind === 'reserve') return `Für Größeres, ohne festes Ziel${ratePart}`;
  const until = pot.targetMonth ? `Sparziel bis ${monthLong(pot.targetMonth)}` : 'Sparziel';
  return `${until}${ratePart}`;
}

export function PotsPage() {
  const h = useHousehold();
  const month = openMonth(h);
  const running = month ? potsOfMonth(h, month).filter((p) => !p.archived || potRest(h, month, p.id) !== 0) : [];
  const saving = savingsPots(h);
  const archived = h.pots.filter((p) => p.archived);

  return (
    <>
      <PageHead line={month ? `${monthName(month.id)} · was noch da ist und was zurückliegt` : 'Was zurückliegt'} />
      {month && (
        <>
          <h2>Für den Monat</h2>
          <section className="list" aria-label="Töpfe des Monats">
            {running.length === 0 && <p className="list-empty">Noch kein Topf angelegt.</p>}
            {running.map((p) => (
              <Link key={p.id} to={`/toepfe/${p.id}`} className="pot-link">
                <PotLine name={p.name} rest={potRest(h, month, p.id)} budget={potBudget(month, p.id)} />
                <span className="chev">
                  <Icon name="chevronRight" plain />
                </span>
              </Link>
            ))}
          </section>
        </>
      )}

      <div className="section-head">
        <h2>Zurückgelegt</h2>
        <span className="sum">{formatEuro(savedTotal(h))}</span>
      </div>
      {saving.length === 0 && <p className="hint">Noch kein Sparziel und keine Rücklage.</p>}
      {saving.map((p) => {
        const balance = savingsBalance(h, p.id);
        return (
          <Link key={p.id} to={`/toepfe/${p.id}`} className="row-card">
            <IconDisc name={p.kind === 'goal' ? 'goal' : 'reserve'} />
            <span className="row-card-text">
              <span className="pot-line-head">
                <span className="row-card-title">{p.name}</span>
                <span className="pot-line-amount">
                  <b>{formatEuroShort(balance)}</b>
                  {p.kind === 'goal' && p.target ? ` von ${formatEuroShort(p.target)}` : ''}
                </span>
              </span>
              {p.kind === 'goal' && p.target ? <Bar value={balance} max={p.target} /> : null}
              <span className="row-card-line" style={{ marginTop: 4 }}>
                {savingLine(h, p)}
              </span>
            </span>
            <span className="chev">
              <Icon name="chevronRight" plain />
            </span>
          </Link>
        );
      })}

      <Link to="/toepfe/neu" className="btn wide" style={{ marginTop: 16 }}>
        Topf oder Sparziel anlegen
      </Link>

      {archived.length > 0 && (
        <>
          <h3>Nicht mehr im Plan</h3>
          <section className="list">
            {archived.map((p) => (
              <Link key={p.id} to={`/toepfe/${p.id}`} className="list-row">
                <span className="list-main">
                  <span className="list-title">{p.name}</span>
                </span>
                <span className="chev">
                  <Icon name="chevronRight" plain />
                </span>
              </Link>
            ))}
          </section>
        </>
      )}
    </>
  );
}
