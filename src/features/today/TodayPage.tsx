import { Link } from 'react-router';
import { nowIso, useToday } from '../../app/useToday';
import { useAct } from '../../app/useAct';
import { useHousehold } from '../../data/StoreContext';
import { giveNow } from '../../domain/actions';
import { addMonths, formatDayMonth, formatLong, lastDay, monthName } from '../../domain/dates';
import {
  activeAccounts,
  balances,
  expectedStatus,
  fixedStatus,
  freeMoney,
  givingStatus,
  monthlyPots,
  openMonth,
  potBudget,
  potRest,
  potsOfMonth,
  restsTotal,
} from '../../domain/ledger';
import { formatEuro, formatEuroShort } from '../../domain/money';
import { nextToPlan } from '../../domain/monthFlow';

import { Icon, IconDisc } from '../../ui/Icons';
import { PageHead } from '../../ui/PageHeader';
import { PotTile } from '../pots/PotTile';
import { tileColumns, tileSpans } from '../pots/tiles';
import { CASH_KEY, tillRows } from '../month/tills';

export function TodayPage() {
  const h = useHousehold();
  const today = useToday();
  const act = useAct();
  const month = openMonth(h);
  const b = balances(h);
  const tills = (
    <div className="tills">
      {tillRows(h)
        .filter((r) => r.key !== CASH_KEY)
        .map((r) => (
          <span key={r.key}>
            {r.label} <b className="num">{formatEuro(r.app)}</b>
          </span>
        ))}
      <span>
        Geldbeutel <b className="num">{formatEuro(b.cash)}</b>
      </span>
    </div>
  );

  if (!month) {
    const next = nextToPlan(h);
    return (
      <>
        <PageHead line={formatLong(today)} />
        <section className="card">
          <div className="label-caps">{next ? `Für ${monthName(next.month)} zu verteilen` : `Auf ${activeAccounts(h, true).length > 1 ? 'den Konten' : 'Konto'} und im Geldbeutel`}</div>
          <div className="big-sum">{formatEuro(next ? next.available : b.total)}</div>
          {tills}
        </section>
        {next && (
          <Link to="/monat/planen" className="row-card">
            <IconDisc name="month" />
            <span className="row-card-text">
              <span className="row-card-title">Der {monthName(next.month)} beginnt</span>
              <span className="row-card-line">Mit Wort und Gebet planen</span>
            </span>
            <span className="chev">
              <Icon name="chevronRight" plain />
            </span>
          </Link>
        )}
      </>
    );
  }

  const giving = givingStatus(h, month);
  const openFixed = fixedStatus(h, month).filter((s) => s.state === 'open');
  const openSum = openFixed.reduce((a, s) => a + s.item.amount, 0);
  const days = [...new Set(openFixed.map((s) => s.item.day))];
  const free = freeMoney(h, month);
  const pots = potsOfMonth(h, month).filter((p) => !p.archived || potRest(h, month, p.id) !== 0);
  // Only the pots pinned to Heute; the others are under "Alle Töpfe".
  const pinned = pots.filter((p) => !p.unpinned);
  const columns = tileColumns(pinned.length);
  const spans = tileSpans(pinned.map((p) => !!p.wide), columns);
  const unpinned = pots.length - pinned.length;
  const noPots = monthlyPots(h).length === 0;

  return (
    <>
      <PageHead line={formatLong(today)} />
      <section className="card" aria-label="Noch in den Töpfen">
        <div className="label-caps">Noch in den Töpfen</div>
        <div className="big-sum">{formatEuro(restsTotal(h, month))}</div>
        {tills}
      </section>

      {expectedStatus(h, month)
        .filter((x) => x.state === 'open')
        .map((x) => (
          <Link key={x.item.id} to="/eintragen" state={{ expectedId: x.item.id }} className="row-card">
            <IconDisc name="income" />
            <span className="row-card-text">
              <span className="row-card-title">
                Erwartet: {x.item.note} · {formatEuroShort(x.item.amount)}
              </span>
              <span className="row-card-line">Eintragen, wenn es eingegangen ist</span>
            </span>
            <span className="chev">
              <Icon name="chevronRight" plain />
            </span>
          </Link>
        ))}

      {today > lastDay(month.id) && (
        <Link to="/monat" className="row-card">
          <IconDisc name="month" />
          <span className="row-card-text">
            <span className="row-card-title">Der {monthName(addMonths(month.id, 1))} beginnt</span>
            <span className="row-card-line">Den {monthName(month.id)} abschließen, dann mit Wort und Gebet planen</span>
          </span>
          <span className="chev">
            <Icon name="chevronRight" plain />
          </span>
        </Link>
      )}

      {month.giving > 0 &&
        (giving.given ? (
          <div className="row-card">
            <IconDisc name="heart" />
            <span className="row-card-text">
              <span className="row-card-title">Spenden · {formatEuroShort(giving.amount)}</span>
              <span className="row-card-line">
                {giving.booking ? `Am ${formatDayMonth(giving.booking.date)} zuerst gegeben` : 'Zuerst gegeben'}
              </span>
            </span>
            <span className="tick-done">
              <Icon name="check" size={24} plain label="gegeben" />
            </span>
          </div>
        ) : (
          <div className="row-card">
            <IconDisc name="heart" />
            <span className="row-card-text">
              <span className="row-card-title">Spenden · {formatEuroShort(month.giving)}</span>
              <span className="row-card-line">Für {monthName(month.id)} noch nicht eingetragen</span>
            </span>
            <button type="button" className="btn small" onClick={() => void act((x) => giveNow(x, today, nowIso()), 'Als gegeben eingetragen')}>
              Als gegeben eintragen
            </button>
          </div>
        ))}

      {openFixed.length > 0 && (
        <Link to="/mehr/feste-kosten" className="row-card">
          <IconDisc name="list" />
          <span className="row-card-text">
            <span className="row-card-title">
              {openFixed.length === 1 ? '1 Lastschrift' : `${openFixed.length} Lastschriften`}
              {days.length === 1 ? ` am ${days[0]}.` : ' offen'}
            </span>
            <span className="row-card-line">{formatEuro(openSum)} · bestätigen, wenn abgebucht</span>
          </span>
          <span className="chev">
            <Icon name="chevronRight" plain />
          </span>
        </Link>
      )}

      {free !== 0 && (
        <Link to="/toepfe" className="row-card">
          <IconDisc name={free > 0 ? 'income' : 'info'} />
          <span className="row-card-text">
            <span className="row-card-title">
              {free > 0 ? `Noch nicht verteilt · ${formatEuroShort(free)}` : `${formatEuroShort(-free)} mehr verplant, als da ist`}
            </span>
            <span className="row-card-line">
              {free > 0
                ? 'Wird beim Abschluss verteilt, oder du legst es jetzt zurück.'
                : 'Gleich es aus einem Topf oder beim Abschluss aus.'}
            </span>
          </span>
          <span className="chev">
            <Icon name="chevronRight" plain />
          </span>
        </Link>
      )}

      <section className="card" aria-labelledby="pots-today">
        <div className="card-head">
          <h2 id="pots-today">Töpfe</h2>
          <Link to="/toepfe">Alle Töpfe</Link>
        </div>
        {noPots ? (
          <p className="list-empty">Noch kein Topf angelegt.</p>
        ) : (
          <>
            {pinned.length > 0 && (
              <div className={columns === 3 ? 'pot-tiles many' : 'pot-tiles'}>
                {pinned.map((p, i) => (
                  <PotTile
                    key={p.id}
                    to={`/toepfe/${p.id}`}
                    name={p.name}
                    rest={potRest(h, month, p.id)}
                    budget={potBudget(month, p.id)}
                    span={spans[i]!}
                  />
                ))}
              </div>
            )}
            {unpinned > 0 && (
              <p className="list-empty">
                {pinned.length === 0
                  ? 'Kein Topf ist an „Heute“ angeheftet. Unter „Alle Töpfe“ stehen alle.'
                  : unpinned === 1
                    ? 'Ein weiterer Topf steht unter „Alle Töpfe“.'
                    : `${unpinned} weitere Töpfe stehen unter „Alle Töpfe“.`}
              </p>
            )}
          </>
        )}
      </section>

      <Link to="/eintragen" className="btn primary wide">
        Ausgabe eintragen
      </Link>
    </>
  );
}

