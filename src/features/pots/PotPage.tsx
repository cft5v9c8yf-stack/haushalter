import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAct } from '../../app/useAct';
import { nowIso, useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { movePot, putAside, setPotArchived, setPotPlan, setPotTile, takeBack, updatePot } from '../../domain/actions';
import { addMonths, formatNumeric, monthLong, monthName, monthNameShort, monthOf, type MonthId } from '../../domain/dates';
import {
  averages,
  bookingsOfMonth,
  freeMoney,
  monthlyPots,
  newestFirst,
  openMonth,
  potBudget,
  potById,
  potOutflow,
  potRest,
  potSpent,
  savingsBalance,
} from '../../domain/ledger';
import type { Household, Month, Pot, SavingsMove } from '../../domain/model';
import { formatEuro, formatEuroShort, sum, type Cents } from '../../domain/money';
import { bookingLabel } from '../../domain/tags';
import { isSetupMonth, monthsUntil, neededRate, releasedPlan } from '../../domain/monthFlow';
import { AmountField, Bar, Seg, Sheet } from '../../ui/bits';
import { Icon } from '../../ui/Icons';
import { MonthSelect } from '../../ui/MonthSelect';
import { PageHead } from '../../ui/PageHeader';
import { BookingRow } from '../week/WeekPage';
import { savingLine } from './PotsPage';

const BACK = { to: '/toepfe', label: 'Töpfe' };

export function PotPage() {
  const { id = '' } = useParams();
  const h = useHousehold();
  const pot = potById(h, id);
  if (!pot) {
    return (
      <>
        <PageHead title="Topf" back={BACK} />
        <p className="hint">Diesen Topf gibt es nicht mehr.</p>
      </>
    );
  }
  return pot.kind === 'monthly' ? <RunningPot pot={pot} /> : <SavingPot pot={pot} />;
}

// ------------------------------------------------------------------ running pot

/** The last six months the household has, up to the open one. */
function lastMonths(h: Household, count = 6): Month[] {
  return [...h.months].sort((a, b) => a.id.localeCompare(b.id)).slice(-count);
}

/** Heights in the chart (150px): the bars, and the month names beneath them (see app.css). */
const BAR_AREA = 110;
const LABEL_AREA = 21;

function SpentChart({ h, pot }: { h: Household; pot: Pot }) {
  const months = lastMonths(h);
  const open = openMonth(h);
  const plan = open ? (open.plans[pot.id] ?? 0) : (months.at(-1)?.plans[pot.id] ?? 0);
  const values = months.map((m) => ({ m, spent: Math.max(0, potSpent(h, m.id, pot.id)) }));
  const max = Math.max(plan, ...values.map((v) => v.spent), 1) * 1.15;
  return (
    <div className="chart" role="img" aria-label={`Ausgegeben in den letzten Monaten, Plan ${formatEuroShort(plan)}`}>
      {values.map(({ m, spent }) => (
        <div key={m.id} className={`chart-col${m.status === 'open' ? ' is-current' : ''}`}>
          <span className="chart-value">{formatEuroShort(Math.round(spent / 100) * 100)}</span>
          <span className="chart-bar" style={{ height: `${(spent / max) * BAR_AREA}px` }} />
          <span className="chart-label">{monthNameShort(m.id)}</span>
        </div>
      ))}
      {plan > 0 && (
        <div className="chart-plan" style={{ bottom: `${LABEL_AREA + (plan / max) * BAR_AREA}px` }}>
          <span>Plan {formatEuroShort(plan)}</span>
        </div>
      )}
    </div>
  );
}

function RunningPot({ pot }: { pot: Pot }) {
  const h = useHousehold();
  const act = useAct();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const month = openMonth(h);
  const avg = averages(h);
  const average = avg.byPot[pot.id];
  const items = month ? bookingsOfMonth(h, month.id).filter((b) => b.potId === pot.id).sort(newestFirst) : [];
  const group = monthlyPots(h);
  const place = group.findIndex((p) => p.id === pot.id);

  return (
    <>
      <PageHead title={pot.name} line={pot.archived ? 'Nicht mehr im Plan' : month ? monthLong(month.id) : undefined} back={BACK} />
      {month && (
        <section className="card">
          <div className="label-caps">Noch da</div>
          <div className="big-sum">{potRest(h, month, pot.id) >= 0 ? formatEuro(potRest(h, month, pot.id)) : formatEuro(0)}</div>
          <Bar value={potRest(h, month, pot.id)} max={potBudget(month, pot.id)} />
          <div className="kv">
            <span>Plan im {monthName(month.id)}</span>
            <span className="num">{formatEuro(month.plans[pot.id] ?? 0)}</span>
          </div>
          {(month.carry[pot.id] ?? 0) !== 0 && (
            <div className="kv">
              <span>Mitgenommen aus dem {monthName(addMonths(month.id, -1))}</span>
              <span className="num">{formatEuro(month.carry[pot.id]!)}</span>
            </div>
          )}
          <div className="kv">
            <span>Ausgegeben</span>
            <span className="num">{formatEuro(potSpent(h, month.id, pot.id))}</span>
          </div>
          {potRest(h, month, pot.id) < 0 && (
            <p className="footnote over">{formatEuro(-potRest(h, month, pot.id))} über dem Plan. Beim Abschluss wird es aus dem neuen Monat ausgeglichen.</p>
          )}
        </section>
      )}

      <h2>Die letzten Monate</h2>
      <section className="card">
        <SpentChart h={h} pot={pot} />
        {average !== undefined ? (
          <>
            <div className="kv">
              <span>
                Durchschnitt ({avg.months.length === 1 ? '1 abgeschlossener Monat' : `${avg.months.length} abgeschlossene Monate`})
              </span>
              <span className="num">{formatEuro(average)}</span>
            </div>
            {month && (month.plans[pot.id] ?? 0) > 0 && (
              <div className="kv">
                <span>Zum Plan</span>
                <span className="num">
                  {average === month.plans[pot.id]
                    ? 'genau im Plan'
                    : average > month.plans[pot.id]!
                      ? `${formatEuro(average - month.plans[pot.id]!)} über dem Plan`
                      : `${formatEuro(month.plans[pot.id]! - average)} unter dem Plan`}
                </span>
              </div>
            )}
          </>
        ) : (
          <p className="footnote">Der Durchschnitt erscheint, sobald ein Monat abgeschlossen ist.</p>
        )}
      </section>

      {month && (
        <>
          <div className="section-head">
            <h2>Im {monthName(month.id)}</h2>
            <span className="sum">{formatEuro(sum(items.map((b) => b.amount)))}</span>
          </div>
          <section className="list" aria-label={`Einträge im ${monthName(month.id)}`}>
            {items.length === 0 && <p className="list-empty">Noch nichts eingetragen.</p>}
            {items.map((b) => (
              <BookingRow key={b.id} h={h} b={b} withDay="date" />
            ))}
          </section>
        </>
      )}

      <div className="button-row">
        {month && !pot.archived && (
          <Link to="/eintragen" state={{ potId: pot.id }} className="btn primary">
            Ausgabe eintragen
          </Link>
        )}
        <button type="button" className="btn" onClick={() => setEditing(true)}>
          Topf ändern
        </button>
      </div>

      {!pot.archived && group.length > 1 && (
        <div className="button-row">
          <button type="button" className="btn small" disabled={place <= 0} onClick={() => void act((x) => movePot(x, pot.id, -1))}>
            <Icon name="chevronUp" plain /> Weiter nach oben
          </button>
          <button type="button" className="btn small" disabled={place >= group.length - 1} onClick={() => void act((x) => movePot(x, pot.id, 1))}>
            <Icon name="chevronDown" plain /> Weiter nach unten
          </button>
        </div>
      )}

      {editing && (
        <RunningPotSheet
          pot={pot}
          month={month}
          onClose={() => setEditing(false)}
          onArchived={() => void navigate('/toepfe', { replace: true })}
        />
      )}
    </>
  );
}

function RunningPotSheet({ pot, month, onClose, onArchived }: { pot: Pot; month?: Month; onClose: () => void; onArchived: () => void }) {
  const h = useHousehold();
  const act = useAct();
  const [name, setName] = useState(pot.name);
  const [pinned, setPinned] = useState(!pot.unpinned);
  const [wide, setWide] = useState(!!pot.wide);
  const [plan, setPlan] = useState<Cents | null>(month ? (month.plans[pot.id] ?? 0) : null);
  const before = month ? (month.plans[pot.id] ?? 0) : 0;
  const free = month ? freeMoney(h, month) : 0;
  const save = async () => {
    const ok = await act((x) => {
      let next = updatePot(x, pot.id, { name });
      if (pinned === !!pot.unpinned || wide !== !!pot.wide) next = setPotTile(next, pot.id, { pinned, wide });
      if (month && plan !== null && plan !== before) next = setPotPlan(next, pot.id, plan);
      return next;
    }, 'Gespeichert');
    if (ok) onClose();
  };
  return (
    <Sheet title="Topf ändern" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="field">
          <label htmlFor="pot-name">Name</label>
          <input id="pot-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </div>
        {month && !pot.archived && (
          <AmountField
            label={`Plan im ${monthName(month.id)}`}
            cents={plan}
            onCents={setPlan}
            hint={`Mehr Plan kommt aus dem noch nicht Verteilten (jetzt ${formatEuro(free)}); weniger Plan macht Geld frei.`}
          />
        )}
        <label className="check-line" style={{ marginTop: 14 }}>
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
          <span>An „Heute“ anheften</span>
        </label>
        {pinned ? (
          <div className="field">
            <span className="field-label">Kachel auf „Heute“</span>
            <Seg
              label="Kachel auf „Heute“"
              value={wide ? 'wide' : 'narrow'}
              options={[
                { value: 'narrow', label: 'Schmal' },
                { value: 'wide', label: 'Breit' },
              ]}
              onChange={(v) => setWide(v === 'wide')}
              full
            />
            <p className="field-hint">Eine breite Kachel nimmt zwei Plätze ein. Bleibt am Ende einer Reihe Platz, wird die letzte Kachel von selbst breiter.</p>
          </div>
        ) : (
          <p className="field-hint">Der Topf steht dann nur unter „Alle Töpfe“. Er zählt weiter mit.</p>
        )}
        <button type="submit" className="btn primary wide" style={{ marginTop: 14 }} disabled={!name.trim() || plan === null || plan < 0}>
          Änderung speichern
        </button>
      </form>
      {pot.archived ? (
        <button
          type="button"
          className="btn wide"
          style={{ marginTop: 10 }}
          onClick={async () => {
            if (await act((x) => setPotArchived(x, pot.id, false), 'Wieder im Plan')) onClose();
          }}
        >
          Wieder in den Plan nehmen
        </button>
      ) : (
        <>
          <button
            type="button"
            className="btn wide"
            style={{ marginTop: 10 }}
            onClick={async () => {
              if (await act((x) => setPotArchived(x, pot.id, true), 'Nicht mehr im Plan')) onArchived();
            }}
          >
            Nicht mehr planen
          </button>
          <p className="field-hint">Der Topf bleibt in diesem Monat stehen, solange etwas darin ist, und wird ab dem nächsten Plan nicht mehr geplant. Was eingetragen ist, bleibt.</p>
        </>
      )}
    </Sheet>
  );
}

// ------------------------------------------------------------------ goal and reserve

const SOURCE: Record<SavingsMove['source'], string> = {
  start: 'Schon vorher zurückgelegt',
  rate: 'Monatsrate',
  leftover: 'Rest beim Abschluss',
  free: 'Aus dem noch nicht Verteilten',
};

interface HistoryItem {
  id: string;
  date: string;
  title: string;
  amount: Cents;
}

function history(h: Household, pot: Pot): HistoryItem[] {
  const moves = h.savings
    .filter((s) => s.potId === pot.id)
    .map((s) => ({
      id: s.id,
      date: s.date,
      title:
        s.amount < 0
          ? `Zurückgenommen${s.note ? ` · ${s.note}` : ''}`
          : s.source === 'leftover' && s.note
            ? `Rest aus ${s.note}`
            : s.source === 'rate' && s.note
              ? s.note
              : `${SOURCE[s.source]}${s.note && s.source !== 'rate' ? ` · ${s.note}` : ''}`,
      amount: s.amount,
    }));
  const spent = h.bookings
    .filter((b) => (b.kind === 'expense' || b.kind === 'refund') && b.potId === pot.id)
    .map((b) => {
      const word = b.kind === 'refund' ? 'Erstattet' : 'Ausgegeben';
      const label = bookingLabel(b);
      return { id: b.id, date: b.date, title: label ? `${word} · ${label}` : word, amount: -potOutflow(b) };
    });
  return [...moves, ...spent].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

function SavingPot({ pot }: { pot: Pot }) {
  const h = useHousehold();
  const act = useAct();
  const navigate = useNavigate();
  const today = useToday();
  const [sheet, setSheet] = useState<'goal' | 'put' | 'take' | null>(null);
  const month = openMonth(h);
  const balance = savingsBalance(h, pot.id);
  const from: MonthId = month?.id ?? monthOf(today);
  const needed = neededRate(h, pot, month ? addMonths(month.id, 1) : from);
  const items = history(h, pot);
  // In the month of the setup the rate counts from the next month on: say so, with the rate as planned.
  const firstMonth = month !== undefined && isSetupMonth(h, month);
  const rate = month ? (firstMonth ? (releasedPlan(h, month).rates[pot.id] ?? 0) : (month.rates[pot.id] ?? 0)) : 0;
  const goal = pot.kind === 'goal';

  return (
    <>
      <PageHead title={pot.name} line={goal ? savingLine(h, pot) : 'Rücklage · für Größeres, ohne festes Ziel'} back={BACK} />
      <section className="card">
        <div className="label-caps">Zurückgelegt</div>
        <div className="big-sum">
          {formatEuro(balance)}
          {goal && pot.target !== undefined && <span className="big-sum-of"> von {formatEuroShort(pot.target)}</span>}
        </div>
        {goal && pot.target !== undefined && <Bar value={balance} max={pot.target} />}
        {balance < 0 && (
          <p className="field-hint">
            Hier ist {formatEuro(-balance)} mehr ausgegeben, als zurückgelegt war. Beim nächsten Planen kannst du es wieder zurücklegen.
          </p>
        )}
        {goal && pot.target !== undefined && (
          <div className="kv">
            <span>Noch offen</span>
            <span className="num">{formatEuro(Math.max(0, pot.target - balance))}</span>
          </div>
        )}
        {goal && pot.targetMonth && (
          <div className="kv">
            <span>Bis {monthLong(pot.targetMonth)}</span>
            <span className="num">
              {pot.targetMonth <= from ? 'erreicht' : (() => {
                const n = monthsUntil(month ? addMonths(month.id, 1) : from, pot.targetMonth);
                return `noch ${n} ${n === 1 ? 'Monat' : 'Monate'}`;
              })()}
            </span>
          </div>
        )}
        {needed !== undefined && (
          <div className="kv">
            <span>Nötig im Monat</span>
            <span className="num">{needed > 0 ? formatEuroShort(needed) : 'nichts mehr'}</span>
          </div>
        )}
        {month && (
          <div className="kv">
            <span>{firstMonth ? `Rate ab ${monthName(addMonths(month.id, 1))}` : `Rate im ${monthName(month.id)}`}</span>
            <span className="num">{formatEuroShort(rate)}</span>
          </div>
        )}
        {needed !== undefined && needed > 0 && month && rate < needed && (
          <p className="footnote">Mit {formatEuroShort(rate)} im Monat reicht es nicht ganz bis {monthLong(pot.targetMonth!)}. Beim nächsten Planen kannst du die Rate anpassen.</p>
        )}
      </section>

      <div className="button-row">
        {month && (
          <button type="button" className="btn primary" onClick={() => setSheet('put')}>
            Betrag zurücklegen
          </button>
        )}
        <button type="button" className="btn" onClick={() => setSheet('goal')}>
          {goal ? 'Ziel ändern' : 'Rücklage ändern'}
        </button>
      </div>
      {month && balance > 0 && (
        <button type="button" className="btn link" onClick={() => setSheet('take')}>
          Geld zurücknehmen
        </button>
      )}

      <h2>Verlauf</h2>
      <section className="list" aria-label="Verlauf">
        {items.length === 0 && <p className="list-empty">Noch nichts zurückgelegt.</p>}
        {items.map((i) => (
          <div key={i.id} className="list-row">
            <span className="list-main">
              <span className="list-title one-line">{i.title}</span>
              <span className="list-meta">{formatNumeric(i.date)}</span>
            </span>
            <span className="list-end num">{formatEuro(i.amount, { sign: true })}</span>
          </div>
        ))}
      </section>
      <p className="footnote">Ausgeben aus dem Zurückgelegten: unter „Eintragen“ bei „Aus welchem Topf?“; die Sparziele stehen dort mit gestricheltem Rand.</p>

      {sheet === 'goal' && <GoalSheet pot={pot} onClose={() => setSheet(null)} onArchived={() => void navigate('/toepfe', { replace: true })} />}
      {sheet === 'put' && month && <PutAsideSheet pot={pot} month={month} onClose={() => setSheet(null)} />}
      {sheet === 'take' && month && (
        <TakeBackSheet pot={pot} balance={balance} onClose={() => setSheet(null)} act={act} />
      )}
    </>
  );
}

function GoalSheet({ pot, onClose, onArchived }: { pot: Pot; onClose: () => void; onArchived: () => void }) {
  const h = useHousehold();
  const act = useAct();
  const today = useToday();
  const [name, setName] = useState(pot.name);
  const [target, setTarget] = useState<Cents | null>(pot.target ?? null);
  const [targetMonth, setTargetMonth] = useState<MonthId | ''>(pot.targetMonth ?? '');
  const goal = pot.kind === 'goal';
  const balance = savingsBalance(h, pot.id);
  const save = async () => {
    const ok = await act(
      (x) => updatePot(x, pot.id, { name, target: goal && target ? target : undefined, targetMonth: goal && targetMonth ? targetMonth : undefined }),
      'Gespeichert',
    );
    if (ok) onClose();
  };
  return (
    <Sheet title={goal ? 'Ziel ändern' : 'Rücklage ändern'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="field">
          <label htmlFor="goal-name">Name</label>
          <input id="goal-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </div>
        {goal && (
          <>
            <AmountField label="Ziel (freiwillig)" cents={target} onCents={setTarget} />
            <MonthSelect
              label="Bis (freiwillig)"
              value={targetMonth}
              onChange={setTargetMonth}
              from={pot.targetMonth && pot.targetMonth < monthOf(today) ? pot.targetMonth : addMonths(monthOf(today), 1)}
              optional
            />
            <p className="field-hint">Das Geld soll da sein, wenn dieser Monat beginnt.</p>
          </>
        )}
        <button type="submit" className="btn primary wide" style={{ marginTop: 14 }} disabled={!name.trim() || (target !== null && target <= 0)}>
          Änderung speichern
        </button>
      </form>
      {balance === 0 && (
        <button
          type="button"
          className="btn wide"
          style={{ marginTop: 10 }}
          onClick={async () => {
            if (await act((x) => setPotArchived(x, pot.id, !pot.archived), pot.archived ? 'Wieder aufgenommen' : 'Abgelegt')) {
              if (pot.archived) onClose();
              else onArchived();
            }
          }}
        >
          {pot.archived ? 'Wieder aufnehmen' : goal ? 'Sparziel ablegen' : 'Rücklage ablegen'}
        </button>
      )}
    </Sheet>
  );
}

function PutAsideSheet({ pot, month, onClose }: { pot: Pot; month: Month; onClose: () => void }) {
  const h = useHousehold();
  const act = useAct();
  const today = useToday();
  const free = freeMoney(h, month);
  // From a pot, only what is still there and not more than its plan (0.15.4).
  const canMove = (id: string) => Math.max(0, Math.min(month.plans[id] ?? 0, potRest(h, month, id)));
  const sources = monthlyPots(h).filter((p) => canMove(p.id) > 0);
  const [from, setFrom] = useState<string>(free > 0 ? 'free' : (sources[0]?.id ?? 'free'));
  const [amount, setAmount] = useState<Cents | null>(null);
  const limit = from === 'free' ? free : canMove(from);
  const date = monthOf(today) === month.id ? today : month.id < monthOf(today) ? `${month.id}-28` : `${month.id}-01`;
  const save = async () => {
    if (!amount) return;
    if (await act((x) => putAside(x, { potId: pot.id, amount, from, date }, nowIso()), `Für ${pot.name} zurückgelegt`)) onClose();
  };
  return (
    <Sheet title={`Für ${pot.name} zurücklegen`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <AmountField label="Betrag" cents={amount} onCents={setAmount} autoFocus />
        <div className="field">
          <label htmlFor="put-from">Woher</label>
          <select id="put-from" className="input" value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="free">Noch nicht verteilt ({formatEuro(free)})</option>
            {sources.map((p) => (
              <option key={p.id} value={p.id}>
                Aus {p.name} (noch {formatEuro(canMove(p.id))})
              </option>
            ))}
          </select>
          <p className="field-hint">
            {from === 'free'
              ? 'Was eingegangen und noch nicht verteilt ist.'
              : `Nur in diesem Monat: Der Plan von ${potById(h, from)?.name ?? ''} wird um den Betrag kleiner. Im nächsten Monat gilt wieder der alte Plan.`}
          </p>
        </div>
        <button type="submit" className="btn primary wide" style={{ marginTop: 14 }} disabled={!amount || amount <= 0 || amount > limit}>
          {amount ? `${formatEuro(amount)} zurücklegen` : 'Zurücklegen'}
        </button>
        {amount !== null && amount > limit && <p className="field-hint">So viel ist dort nicht: {formatEuro(limit)}.</p>}
      </form>
    </Sheet>
  );
}

function TakeBackSheet({
  pot,
  balance,
  onClose,
  act,
}: {
  pot: Pot;
  balance: Cents;
  onClose: () => void;
  act: ReturnType<typeof useAct>;
}) {
  const today = useToday();
  const [amount, setAmount] = useState<Cents | null>(null);
  const [note, setNote] = useState('');
  const save = async () => {
    if (!amount) return;
    if (await act((x) => takeBack(x, { potId: pot.id, amount, date: today, note }, nowIso()), 'Zurückgenommen')) onClose();
  };
  return (
    <Sheet title={`Aus ${pot.name} zurücknehmen`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <AmountField label="Betrag" cents={amount} onCents={setAmount} autoFocus hint={`Dort liegen ${formatEuro(balance)}. Zurückgenommenes ist wieder frei und wird beim Abschluss verteilt.`} />
        <div className="field">
          <label htmlFor="take-note">Wofür (freiwillig)</label>
          <input id="take-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" />
        </div>
        <button type="submit" className="btn primary wide" style={{ marginTop: 14 }} disabled={!amount || amount <= 0 || amount > balance}>
          {amount ? `${formatEuro(amount)} zurücknehmen` : 'Zurücknehmen'}
        </button>
      </form>
    </Sheet>
  );
}

