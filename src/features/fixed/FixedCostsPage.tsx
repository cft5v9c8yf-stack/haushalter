import { useState, type ReactNode } from 'react';
import { useAct } from '../../app/useAct';
import { nowIso, useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import {
  addFixedCost,
  addFixedToOpenMonth,
  confirmFixed,
  setFixedCostArchived,
  setFixedCostPinned,
  setFixedDropped,
  unconfirmFixed,
  updateFixedCost,
  type FixedCostInput,
} from '../../domain/actions';
import { formatDayMonth, monthName, monthOf, type IsoDate, type MonthId } from '../../domain/dates';
import { activeAccounts, fixedAccountId, fixedDue, fixedStatus, loans, mainAccount, openMonth, type FixedStatus } from '../../domain/ledger';
import type { FixedCost, Household, Month, Rhythm } from '../../domain/model';
import { formatEuro, sum, type Cents } from '../../domain/money';
import { dueDate } from '../../domain/monthFlow';
import { AmountField, Seg, Sheet } from '../../ui/bits';
import { DaySelect, MonthOfYearSelect } from '../../ui/DaySelect';
import { Icon } from '../../ui/Icons';
import { MonthSelect } from '../../ui/MonthSelect';
import { PageHead } from '../../ui/PageHeader';
import { RowMenu } from '../../ui/RowMenu';
import { LoanCard } from './LoanCard';

/** The day a confirmation is booked on: today in the running month, else the day it was due. */
function confirmDate(month: Month, status: FixedStatus, today: IsoDate): IsoDate {
  return monthOf(today) === month.id ? today : dueDate(month.id, status.item);
}

function MonthItem({ h, month, s, onOpen }: { h: Household; month: Month; s: FixedStatus; onOpen: () => void }) {
  const act = useAct();
  const today = useToday();
  const yearly = h.fixedCosts.find((f) => f.id === s.item.fixedCostId)?.rhythm === 'yearly';
  const meta =
    s.state === 'paid'
      ? `Am ${formatDayMonth(s.booking!.date)} abgebucht${s.paid !== s.item.amount ? ` · geplant ${formatEuro(s.item.amount)}` : ''}`
      : s.state === 'dropped'
        ? 'Fällt in diesem Monat weg'
        : `Am ${s.item.day}.${yearly ? ' · einmal im Jahr' : ''}`;
  return (
    <div className="list-row">
      <button type="button" className="list-main link-like" onClick={onOpen}>
        <span className="list-title">{s.item.name}</span>
        <span className="list-meta">{meta}</span>
      </button>
      {s.state === 'paid' && (
        <span className="list-end">
          <span className="num">{formatEuro(s.paid)}</span>
          <span className="tick-done">
            <Icon name="check" size={22} plain label="bestätigt" />
          </span>
        </span>
      )}
      {s.state === 'open' && (
        <button
          type="button"
          className="btn small"
          onClick={() =>
            void act((x) => confirmFixed(x, s.item.fixedCostId, { date: confirmDate(month, s, today) }, nowIso()), `${s.item.name} bestätigt`)
          }
        >
          {formatEuro(s.item.amount)} bestätigen
        </button>
      )}
      {s.state === 'dropped' && <span className="list-end num over">{formatEuro(s.item.amount)}</span>}
    </div>
  );
}

/** One item of the running month: confirm with another amount, take back, or let it drop this month. */
function ItemSheet({ month, s, onClose }: { month: Month; s: FixedStatus; onClose: () => void }) {
  const act = useAct();
  const today = useToday();
  const [amount, setAmount] = useState<Cents | null>(s.item.amount);
  const id = s.item.fixedCostId;
  const run = async (change: (h: Household) => Household, done: string) => {
    if (await act(change, done)) onClose();
  };
  return (
    <Sheet title={s.item.name} onClose={onClose}>
      {s.state === 'paid' && (
        <>
          <p>
            Am {formatDayMonth(s.booking!.date)} mit {formatEuro(s.paid)} bestätigt.
          </p>
          <button type="button" className="btn wide" onClick={() => void run((x) => unconfirmFixed(x, id), 'Bestätigung zurückgenommen')}>
            Bestätigung zurücknehmen
          </button>
        </>
      )}
      {s.state !== 'paid' && (
        <>
          <AmountField
            label="Abgebucht wurden"
            cents={amount}
            onCents={setAmount}
            hint={`Geplant: ${formatEuro(s.item.amount)}. Was weniger abgebucht wird, ist wieder frei; was mehr abgebucht wird, fehlt beim Abschluss.`}
          />
          <button
            type="button"
            className="btn primary wide"
            disabled={amount === null || amount <= 0}
            onClick={() =>
              void run((x) => confirmFixed(x, id, { amount: amount!, date: confirmDate(month, s, today) }, nowIso()), `${s.item.name} bestätigt`)
            }
          >
            Abbuchung bestätigen
          </button>
          {s.state === 'open' ? (
            <button type="button" className="btn wide" style={{ marginTop: 10 }} onClick={() => void run((x) => setFixedDropped(x, id, true), 'Fällt in diesem Monat weg')}>
              Fällt in diesem Monat weg
            </button>
          ) : (
            <button type="button" className="btn wide" style={{ marginTop: 10 }} onClick={() => void run((x) => setFixedDropped(x, id, false), 'Wieder eingeplant')}>
              Wieder einplanen
            </button>
          )}
          {s.state === 'open' && (
            <p className="field-hint">Was wegfällt, ist wieder frei und wird beim Abschluss verteilt.</p>
          )}
        </>
      )}
    </Sheet>
  );
}

interface Draft {
  name: string;
  amount: Cents | null;
  day: number;
  rhythm: Rhythm;
  month: number;
  /** Empty: the main account. */
  accountId: string;
  /** A loan or instalment plan behind the rate. */
  isLoan: boolean;
  total: Cents | null;
  repaidBefore: Cents | null;
  start: MonthId | '';
  end: MonthId | '';
  /** As typed, "4,9". */
  interest: string;
}

/** "4,9" → 4.9; empty → undefined; NaN when it is no number. */
function parseInterest(text: string): number | undefined {
  const t = text.trim().replace('%', '').replace(',', '.').trim();
  if (!t) return undefined;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

/** Create or change the template of a fixed cost. */
function TemplateSheet({ fixed, onClose }: { fixed?: FixedCost; onClose: () => void }) {
  const h = useHousehold();
  const act = useAct();
  const today = useToday();
  const [d, setD] = useState<Draft>({
    name: fixed?.name ?? '',
    amount: fixed?.amount ?? null,
    day: fixed?.day ?? 1,
    rhythm: fixed?.rhythm ?? 'monthly',
    month: fixed?.month ?? Number(today.slice(5, 7)),
    // The main account shows as "Hauptkonto", whichever it is.
    accountId: fixed && fixedAccountId(h, fixed.id) !== mainAccount(h)?.id ? (fixedAccountId(h, fixed.id) ?? '') : '',
    isLoan: !!fixed?.loan,
    total: fixed?.loan?.total ?? null,
    repaidBefore: fixed?.loan?.repaidBefore ?? null,
    start: fixed?.loan?.start ?? monthOf(today),
    end: fixed?.loan?.end ?? '',
    interest: fixed?.loan?.interest !== undefined ? fixed.loan.interest.toLocaleString('de-DE') : '',
  });
  const accounts = activeAccounts(h);
  const main = mainAccount(h);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const interest = parseInterest(d.interest);
  const loanValid = !d.isLoan || (d.total !== null && d.total > 0 && !!d.start && !Number.isNaN(interest));
  const valid = d.name.trim() !== '' && d.amount !== null && d.amount > 0 && loanValid;
  const input = (): FixedCostInput => ({
    name: d.name,
    amount: d.amount!,
    day: d.day,
    rhythm: d.rhythm,
    month: d.rhythm === 'yearly' ? d.month : undefined,
    accountId: d.accountId || undefined,
    loan: d.isLoan
      ? {
          total: d.total ?? 0,
          repaidBefore: d.repaidBefore ?? 0,
          start: d.start as MonthId,
          end: d.end || undefined,
          interest,
          // What the bank statement set stays.
          correction: fixed?.loan?.correction,
        }
      : undefined,
  });
  const thisYear = Number(today.slice(0, 4));
  const open = openMonth(h);

  const save = async () => {
    if (!valid) return;
    const ok = fixed
      ? await act((x) => updateFixedCost(x, fixed.id, input()), 'Gespeichert')
      : await act((x) => addFixedCost(x, input(), nowIso()).household, 'Angelegt');
    if (ok) onClose();
  };

  return (
    <Sheet title={fixed ? fixed.name : 'Feste Ausgabe anlegen'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="field">
          <label htmlFor="fixed-name">Name</label>
          <input id="fixed-name" className="input" value={d.name} onChange={(e) => set({ name: e.target.value })} autoComplete="off" />
        </div>
        <AmountField label="Betrag" cents={d.amount} onCents={(amount) => set({ amount })} />
        <Seg
          label="Wie oft"
          value={d.rhythm}
          options={[
            { value: 'monthly', label: 'Jeden Monat' },
            { value: 'yearly', label: 'Einmal im Jahr' },
          ]}
          onChange={(rhythm) => set({ rhythm })}
          full
        />
        <div className="two-col">
          <DaySelect id="fixed-day" value={d.day} onChange={(day) => set({ day })} label="Am Tag" />
          {d.rhythm === 'yearly' && <MonthOfYearSelect id="fixed-month" value={d.month} onChange={(month) => set({ month })} label="Im Monat" />}
        </div>
        {accounts.length > 1 && (
          <div className="field">
            <label htmlFor="fixed-account">Vom Konto</label>
            <select id="fixed-account" className="input" value={d.accountId} onChange={(e) => set({ accountId: e.target.value })}>
              <option value="">Hauptkonto ({main?.name})</option>
              {accounts
                .filter((a) => a.id !== main?.id)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </div>
        )}
        <label className="check-line" style={{ marginTop: 14 }}>
          <input type="checkbox" checked={d.isLoan} onChange={(e) => set({ isLoan: e.target.checked })} />
          <span>Darlehen oder Ratenplan</span>
        </label>
        {d.isLoan && (
          <div className="loan-fields">
            <div className="two-col">
              <AmountField label="Betrag insgesamt" cents={d.total} onCents={(total) => set({ total })} />
              <AmountField label="Schon abbezahlt" cents={d.repaidBefore} onCents={(repaidBefore) => set({ repaidBefore })} emptyIsZero />
            </div>
            <MonthSelect label="Erste Rate" value={d.start} onChange={(start) => set({ start })} from={`${thisYear - 20}-01`} years={22} />
            <MonthSelect
              label="Letzte Rate (freiwillig)"
              value={d.end}
              onChange={(end) => set({ end })}
              from={(d.start || monthOf(today)) as MonthId}
              years={35}
              optional
            />
            <div className="field">
              <label htmlFor="fixed-interest">Zinssatz in % (freiwillig)</label>
              <input
                id="fixed-interest"
                className="input"
                inputMode="decimal"
                value={d.interest}
                onChange={(e) => set({ interest: e.target.value })}
                autoComplete="off"
              />
              {Number.isNaN(interest) && <p className="field-hint">Ein Zinssatz wie 4,9.</p>}
            </div>
            <p className="field-hint">
              Der Betrag oben ist die Rate. Jede bestätigte Rate zählt als abbezahlt. Ohne letzte Rate rechnet Haushalter das Ende aus dem, was offen ist.
            </p>
          </div>
        )}
        {open && (
          <p className="field-hint">
            {fixed
              ? `Gilt ab dem nächsten Monatsplan; im ${monthName(open.id)} bleibt, was geplant war.`
              : `Steht ab dem nächsten Monatsplan drin. Fällt sie schon im ${monthName(open.id)} an, plane sie danach dort ein.`}
          </p>
        )}
        <button type="submit" className="btn primary wide" disabled={!valid} style={{ marginTop: 12 }}>
          {fixed ? 'Änderung speichern' : 'Feste Ausgabe anlegen'}
        </button>
        {fixed && !fixed.archived && (
          <button
            type="button"
            className="btn wide"
            style={{ marginTop: 10 }}
            onClick={async () => {
              if (await act((x) => setFixedCostArchived(x, fixed.id, true), 'Archiviert')) onClose();
            }}
          >
            Archivieren
          </button>
        )}
      </form>
    </Sheet>
  );
}

function TemplateRow({ f, onOpen, extra, menu }: { f: FixedCost; onOpen: () => void; extra?: ReactNode; menu?: ReactNode }) {
  const when = f.rhythm === 'yearly' ? `Am ${f.day}. ${monthName(f.month!)}` : `Am ${f.day}.`;
  return (
    <div className="list-row">
      <button type="button" className="list-main link-like" onClick={onOpen}>
        <span className="list-title">
          {f.pinned && (
            <span className="pinned">
              <Icon name="pin" size={16} plain label="angeheftet" />
            </span>
          )}
          {f.name}
        </span>
        <span className="list-meta">{extra ? `${when} · ${formatEuro(f.amount)}` : when}</span>
      </button>
      {extra ?? <span className="list-end num">{formatEuro(f.amount)}</span>}
      {menu}
    </div>
  );
}

/** Pinned fixed costs first; otherwise the order stays as it is. */
const pinnedFirst = <T,>(list: T[], pinned: (x: T) => boolean): T[] => [...list.filter(pinned), ...list.filter((x) => !pinned(x))];

export function FixedCostsPage() {
  const h = useHousehold();
  const act = useAct();
  const month = openMonth(h);
  const [item, setItem] = useState<string | null>(null);
  const [template, setTemplate] = useState<string | 'new' | null>(null);
  const isPinned = (id: string) => !!h.fixedCosts.find((f) => f.id === id)?.pinned;
  const status = month ? pinnedFirst(fixedStatus(h, month), (s) => isPinned(s.item.fixedCostId)) : [];
  const paid = sum(status.filter((s) => s.state === 'paid').map((s) => s.paid));
  const open = sum(status.filter((s) => s.state === 'open').map((s) => s.item.amount));
  const active = h.fixedCosts.filter((f) => !f.archived).sort((a, b) => a.day - b.day || a.order - b.order);
  const monthly = pinnedFirst(
    active.filter((f) => f.rhythm === 'monthly'),
    (f) => !!f.pinned,
  );
  const yearly = pinnedFirst(
    active.filter((f) => f.rhythm === 'yearly').sort((a, b) => a.month! - b.month! || a.day - b.day),
    (f) => !!f.pinned,
  );
  const archived = h.fixedCosts.filter((f) => f.archived);
  const loanList = loans(h, month?.id);
  // Due this month by the templates, but not in the month's plan (added or changed since).
  const missing = month ? fixedDue(h.fixedCosts, month.id).filter((d) => !month.fixed.some((x) => x.fixedCostId === d.fixedCostId)) : [];
  const itemStatus = status.find((s) => s.item.fixedCostId === item);
  const templateFixed = template && template !== 'new' ? h.fixedCosts.find((f) => f.id === template) : undefined;

  const menu = (f: FixedCost) => (
    <RowMenu
      label={`Mehr zu ${f.name}`}
      items={[
        {
          label: f.pinned ? 'Lösen' : 'Anheften',
          onSelect: () => void act((x) => setFixedCostPinned(x, f.id, !f.pinned), f.pinned ? 'Gelöst' : 'Angeheftet'),
        },
        { label: 'Ändern', onSelect: () => setTemplate(f.id) },
        { label: 'Archivieren', onSelect: () => void act((x) => setFixedCostArchived(x, f.id, true), 'Archiviert') },
      ]}
    />
  );

  const addToMonth = (f: FixedCost) =>
    month && (
      <button
        type="button"
        className="btn small"
        onClick={() => void act((x) => addFixedToOpenMonth(x, f.id), `Im ${monthName(month.id)} eingeplant`)}
      >
        Im {monthName(month.id)} einplanen
      </button>
    );

  return (
    <>
      <PageHead title="Feste Kosten" back={{ to: '/mehr', label: 'Mehr' }} />

      {month && (
        <>
          <div className="section-head">
            <h2>Im {monthName(month.id)}</h2>
            <span className="sum">{formatEuro(paid + open)}</span>
          </div>
          <section className="list" aria-label={`Feste Kosten im ${monthName(month.id)}`}>
            {status.length === 0 && <p className="list-empty">In diesem Monat ist keine feste Ausgabe eingeplant.</p>}
            {status.map((s) => (
              <MonthItem key={s.item.fixedCostId} h={h} month={month} s={s} onOpen={() => setItem(s.item.fixedCostId)} />
            ))}
          </section>
          <p className="footnote">
            Bestätigt {formatEuro(paid)} · offen {formatEuro(open)}. Erst was bestätigt ist, geht vom Konto ab.
          </p>
        </>
      )}

      <div className="section-head">
        <h2>Jeden Monat</h2>
        <span className="sum">{formatEuro(sum(monthly.map((f) => f.amount)))}</span>
      </div>
      <section className="list" aria-label="Jeden Monat">
        {monthly.length === 0 && <p className="list-empty">Noch keine feste Ausgabe.</p>}
        {monthly.map((f) => (
          <TemplateRow
            key={f.id}
            f={f}
            onOpen={() => setTemplate(f.id)}
            extra={missing.some((m) => m.fixedCostId === f.id) ? addToMonth(f) : undefined}
            menu={menu(f)}
          />
        ))}
      </section>

      <div className="section-head">
        <h2>Einmal im Jahr</h2>
        <span className="sum">{formatEuro(sum(yearly.map((f) => f.amount)))}</span>
      </div>
      <section className="list" aria-label="Einmal im Jahr">
        {yearly.length === 0 && <p className="list-empty">Keine jährliche Ausgabe.</p>}
        {yearly.map((f) => (
          <TemplateRow
            key={f.id}
            f={f}
            onOpen={() => setTemplate(f.id)}
            extra={missing.some((m) => m.fixedCostId === f.id) ? addToMonth(f) : undefined}
            menu={menu(f)}
          />
        ))}
      </section>
      {loanList.length > 0 && (
        <>
          <div className="section-head">
            <h2>Darlehen und Raten</h2>
            <span className="sum">{formatEuro(sum(loanList.map((l) => l.open)))} offen</span>
          </div>
          <section className="card" aria-label="Darlehen und Raten">
            {loanList.map((l) => (
              <LoanCard key={l.fixedCost.id} s={l} withStatement menu={menu(l.fixedCost)} />
            ))}
          </section>
        </>
      )}
      {missing.length > 0 && month && (
        <p className="footnote">
          „Im {monthName(month.id)} einplanen“ nimmt den Betrag aus dem, was noch nicht verteilt ist.
        </p>
      )}

      <button type="button" className="btn primary wide" onClick={() => setTemplate('new')}>
        Feste Ausgabe anlegen
      </button>

      {archived.length > 0 && (
        <>
          <h2>Archiviert</h2>
          <section className="list" aria-label="Archiviert">
            {archived.map((f) => (
              <TemplateRow
                key={f.id}
                f={f}
                onOpen={() => setTemplate(f.id)}
                extra={
                  <button type="button" className="btn small" onClick={() => void act((x) => setFixedCostArchived(x, f.id, false), 'Wieder eingeplant')}>
                    Wieder einplanen
                  </button>
                }
              />
            ))}
          </section>
        </>
      )}

      {month && itemStatus && <ItemSheet month={month} s={itemStatus} onClose={() => setItem(null)} />}
      {template && <TemplateSheet key={template} fixed={templateFixed} onClose={() => setTemplate(null)} />}
    </>
  );
}
