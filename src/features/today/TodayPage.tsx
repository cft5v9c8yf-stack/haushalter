import { useState } from 'react';
import { Link } from 'react-router';
import { nowIso, useToday } from '../../app/useToday';
import { useAct } from '../../app/useAct';
import { useHousehold } from '../../data/StoreContext';
import { giveNow, putAside } from '../../domain/actions';
import { addMonths, formatDayMonth, formatLong, lastDay, monthName, monthOf } from '../../domain/dates';
import {
  activeAccounts,
  balances,
  expectedStatus,
  fixedStatus,
  freeMoney,
  givingStatus,
  openMonth,
  potRest,
  byOrder,
  goalPots,
  potsOfMonth,
  restsTotal,
  savingsPots,
} from '../../domain/ledger';
import { formatEuro, formatEuroShort, type Cents } from '../../domain/money';
import type { Month } from '../../domain/model';
import { nextToPlan } from '../../domain/monthFlow';

import { AmountField, Sheet } from '../../ui/bits';
import { Icon, IconDisc } from '../../ui/Icons';
import { PageHead } from '../../ui/PageHeader';
import { PotTiles } from './PotTiles';
import { CASH_KEY, tillRows } from '../month/tills';

export function TodayPage() {
  const h = useHousehold();
  const today = useToday();
  const act = useAct();
  const [freeOpen, setFreeOpen] = useState(false);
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
        Bargeld <b className="num">{formatEuro(b.cash)}</b>
      </span>
    </div>
  );

  if (!month) {
    const next = nextToPlan(h);
    return (
      <>
        <PageHead line={formatLong(today)} />
        <section className="card">
          <div className="label-caps">{next ? `Für ${monthName(next.month)} zu verteilen` : `Auf ${activeAccounts(h, true).length > 1 ? 'den Konten' : 'dem Konto'} und in bar`}</div>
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
  // The goals stand among the pots, in the one order of all pots.
  const pots = [...potsOfMonth(h, month).filter((p) => !p.archived || potRest(h, month, p.id) !== 0), ...goalPots(h)].sort(byOrder);

  return (
    <>
      <PageHead
        line={formatLong(today)}
        action={
          <Link to="/eintragen" className="head-plus" aria-label="Eintragen: Ausgabe oder Einnahme">
            <Icon name="plus" plain />
          </Link>
        }
      />
      {/* On the iPad the state of the month stands left, the pots right (0.16.0). */}
      <div className="today-grid">
        <div className="today-main">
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
                    {giving.booking
                      ? `${giving.booking.date > today ? 'Wird am' : 'Am'} ${formatDayMonth(giving.booking.date)} zuerst gegeben`
                      : 'Zuerst gegeben'}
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

          {free > 0 && savingsPots(h).length > 0 && (
            <button type="button" className="row-card" onClick={() => setFreeOpen(true)}>
              <IconDisc name="income" />
              <span className="row-card-text">
                <span className="row-card-title">Noch nicht verteilt · {formatEuroShort(free)}</span>
                <span className="row-card-line">Wird beim Abschluss verteilt, oder du legst es jetzt zurück.</span>
              </span>
              <span className="chev">
                <Icon name="chevronRight" plain />
              </span>
            </button>
          )}
          {free > 0 && savingsPots(h).length === 0 && (
            <div className="row-card">
              <IconDisc name="income" />
              <span className="row-card-text">
                <span className="row-card-title">Noch nicht verteilt · {formatEuroShort(free)}</span>
                <span className="row-card-line">Wird beim Abschluss verteilt.</span>
              </span>
            </div>
          )}
          {free < 0 && (
            <Link to="/toepfe" className="row-card">
              <IconDisc name="info" />
              <span className="row-card-text">
                <span className="row-card-title">{formatEuroShort(-free)} mehr verplant, als da ist</span>
                <span className="row-card-line">Gleich es aus einem Topf oder beim Abschluss aus.</span>
              </span>
              <span className="chev">
                <Icon name="chevronRight" plain />
              </span>
            </Link>
          )}
        </div>
        <div className="today-side">
          <PotTiles month={month} pots={pots} />
        </div>
      </div>
      {freeOpen && <FreeSheet month={month} free={free} onClose={() => setFreeOpen(false)} />}
    </>
  );
}


/** "Noch nicht verteilt" put aside now, into a goal or the reserve (0.15.4). */
function FreeSheet({ month, free, onClose }: { month: Month; free: Cents; onClose: () => void }) {
  const h = useHousehold();
  const act = useAct();
  const today = useToday();
  const targets = savingsPots(h);
  const [target, setTarget] = useState(targets[0]?.id ?? '');
  const [amount, setAmount] = useState<Cents | null>(free);
  const date = monthOf(today) === month.id ? today : month.id < monthOf(today) ? lastDay(month.id) : `${month.id}-01`;
  const name = targets.find((p) => p.id === target)?.name ?? '';
  const save = async () => {
    if (!amount || amount > free) return;
    if (await act((x) => putAside(x, { potId: target, amount, from: 'free', date }, nowIso()), `Für ${name} zurückgelegt`)) onClose();
  };
  return (
    <Sheet title="Noch nicht verteilt" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <p className="hint" style={{ marginTop: 0 }}>
          {formatEuro(free)} sind eingegangen und noch nicht verteilt. Was du jetzt nicht zurücklegst, verteilst du beim Abschluss des{' '}
          {monthName(month.id)} mit.
        </p>
        <AmountField label="Betrag" cents={amount} onCents={setAmount} />
        <div className="field">
          <label htmlFor="free-target">Zurücklegen für</label>
          <select id="free-target" className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
            {targets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn primary wide" style={{ marginTop: 14 }} disabled={!amount || amount <= 0 || amount > free}>
          {amount ? `${formatEuro(amount)} zurücklegen` : 'Zurücklegen'}
        </button>
        {amount !== null && amount > free && <p className="field-hint">So viel ist nicht frei: {formatEuro(free)}.</p>}
      </form>
    </Sheet>
  );
}
