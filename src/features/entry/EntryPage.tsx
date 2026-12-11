import { ask } from '../../app/ask';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useAct } from '../../app/useAct';
import { nowIso, useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { addBooking, deleteBooking, updateBooking, type BookingInput } from '../../domain/actions';
import { formatLong, isValidIsoDate, monthName } from '../../domain/dates';
import { accountLabel, activeAccounts, balances, mainAccount, monthlyPots, openMonth, potRest, savingsBalance, savingsPots, tillEffect } from '../../domain/ledger';
import type { Booking, BookingKind } from '../../domain/model';
import { formatEuro, type Cents } from '../../domain/money';
import { AmountField, Seg } from '../../ui/bits';
import { PageHead } from '../../ui/PageHeader';

const KINDS: { value: BookingKind; label: string }[] = [
  { value: 'expense', label: 'Ausgabe' },
  { value: 'income', label: 'Einnahme' },
  { value: 'withdrawal', label: 'Abheben' },
];
const TRANSFER = { value: 'transfer' as const, label: 'Umbuchen' };

/** Where the money goes from or to: the wallet or an account. */
const CASH = 'cash';

const BUTTON: Record<BookingKind, string> = {
  expense: 'Ausgabe eintragen',
  income: 'Einnahme eintragen',
  withdrawal: 'Abhebung eintragen',
  transfer: 'Umbuchung eintragen',
};

/** A row of buttons to pick one account (or the wallet). */
function AccountChoice({
  label,
  id,
  options,
  value,
  onChange,
}: {
  label: string;
  id: string;
  options: { value: string; label: string }[];
  value: string | undefined;
  onChange: (v: string) => void;
}) {
  return (
    <div className="field">
      <span className="field-label" id={id}>
        {label}
      </span>
      <div className="choice-grid" role="group" aria-labelledby={id}>
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function EntryPage() {
  const h = useHousehold();
  const today = useToday();
  const act = useAct();
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = id ? h.bookings.find((b) => b.id === id) : undefined;
  const month = openMonth(h);

  const [kind, setKind] = useState<BookingKind>(editing?.kind ?? 'expense');
  const [amount, setAmount] = useState<Cents | null>(editing ? editing.amount : null);
  const accounts = activeAccounts(h);
  const several = activeAccounts(h, true).length > 1;
  const mainId = mainAccount(h)?.id;
  // Expense and income: the wallet or an account. Withdrawal and transfer: the account it comes from.
  const [where, setWhere] = useState<string>(
    editing ? (editing.kind !== 'withdrawal' && editing.kind !== 'transfer' && editing.till === 'cash' ? CASH : (editing.accountId ?? mainId ?? CASH)) : CASH,
  );
  const [toId, setToId] = useState<string | undefined>(editing?.toAccountId);
  // From a pot's page the pot comes along preselected.
  const passed = (useLocation().state as { potId?: string } | null)?.potId;
  const [potId, setPotId] = useState<string | undefined>(editing?.potId ?? passed);
  const [note, setNote] = useState(editing?.note ?? '');
  const [date, setDate] = useState(editing?.date ?? today);
  const [busy, setBusy] = useState(false);

  const running = monthlyPots(h);
  const saving = savingsPots(h);
  const pot = potId ? h.pots.find((p) => p.id === potId) : undefined;
  const fromAccount = where === CASH ? mainId : where;
  const valid =
    amount !== null &&
    amount > 0 &&
    isValidIsoDate(date) &&
    (kind !== 'expense' || !!pot) &&
    (kind === 'expense' || kind === 'income' || !!fromAccount) &&
    (kind !== 'transfer' || (!!toId && toId !== fromAccount));

  const chooseKind = (k: BookingKind) => {
    setKind(k);
    // Withdrawal and transfer always start from an account.
    if ((k === 'withdrawal' || k === 'transfer') && where === CASH) setWhere(mainId ?? CASH);
  };

  // The entry as it would be made.
  const draft: Booking | null = useMemo(() => {
    if (amount === null || amount <= 0) return null;
    const base = { id: '', month: '', date, amount, note: '', createdAt: '' };
    if (kind === 'transfer') return toId ? { ...base, kind, till: 'account', accountId: fromAccount, toAccountId: toId } : null;
    if (kind === 'withdrawal') return { ...base, kind, till: 'account', accountId: fromAccount };
    return where === CASH ? { ...base, kind, till: 'cash' } : { ...base, kind, till: 'account', accountId: where };
  }, [amount, kind, where, toId, fromAccount, date]);

  // What the entry would leave behind, said before it is made.
  const effect = useMemo(() => {
    if (!month || !draft) return null;
    const b = balances(h);
    const accountsAfter = { ...b.accounts };
    let cash = b.cash;
    // When changing, take the old entry out first.
    if (editing) {
      const e = tillEffect(editing);
      for (const [a, v] of e.accounts) accountsAfter[a] = (accountsAfter[a] ?? 0) - v;
      cash -= e.cash;
    }
    const e = tillEffect(draft);
    for (const [a, v] of e.accounts) accountsAfter[a] = (accountsAfter[a] ?? 0) + v;
    cash += e.cash;
    return { accounts: accountsAfter, cash };
  }, [h, month, draft, editing]);

  if (!month) {
    return (
      <>
        <PageHead title="Eintragen" back={{ to: '/', label: 'Heute' }} />
        <p className="hint">Gerade ist kein Monat freigegeben. Plane zuerst den neuen Monat; dann kannst du wieder eintragen.</p>
        <Link to="/monat/planen" className="btn primary wide">
          Monat planen
        </Link>
      </>
    );
  }
  if (id && !editing) {
    return (
      <>
        <PageHead title="Eintrag" back={{ to: '/', label: 'Heute' }} />
        <p className="hint">Diesen Eintrag gibt es nicht mehr.</p>
      </>
    );
  }
  const locked = editing && editing.month !== month.id;
  const special = editing && (editing.fixedCostId || editing.giving || editing.adjustment);

  let potHint: string | null = null;
  if (kind === 'expense' && pot && amount !== null && amount > 0) {
    const before =
      pot.kind === 'monthly'
        ? potRest(h, month, pot.id) + (editing?.potId === pot.id && editing.kind === 'expense' ? editing.amount : 0)
        : savingsBalance(h, pot.id) + (editing?.potId === pot.id && editing.kind === 'expense' ? editing.amount : 0);
    const after = before - amount;
    potHint = `Im Topf ${pot.name} ${pot.kind === 'monthly' ? 'sind' : 'liegen'} noch ${formatEuro(before)}, danach ${after >= 0 ? formatEuro(after) : `${formatEuro(-after)} über dem Plan`}.`;
  }

  const submit = async () => {
    if (!valid || busy || amount === null) return;
    setBusy(true);
    const input: BookingInput =
      kind === 'transfer'
        ? { date, amount, kind, till: 'account', accountId: fromAccount, toAccountId: toId, note }
        : kind === 'withdrawal'
          ? { date, amount, kind, till: 'account', accountId: fromAccount, note }
          : {
              date,
              amount,
              kind,
              till: where === CASH ? 'cash' : 'account',
              accountId: where === CASH ? undefined : where,
              potId: kind === 'expense' ? potId : undefined,
              note,
            };
    const ok = await act(
      (x) => (editing ? updateBooking(x, editing.id, input) : addBooking(x, input, nowIso())),
      editing ? 'Geändert' : 'Eingetragen',
    );
    setBusy(false);
    if (!ok) return;
    if (editing) void navigate(-1);
    else void navigate('/', { replace: true });
  };

  return (
    <>
      <PageHead
        title={editing ? 'Eintrag ändern' : 'Eintragen'}
        line={formatLong(today)}
        back={editing ? { to: '/woche', label: 'Woche' } : { to: '/', label: 'Heute' }}
      />
      {locked || special ? (
        <p className="hint">
          {locked
            ? 'Dieser Eintrag gehört zu einem abgeschlossenen Monat. Eine Korrektur trägst du als neuen Eintrag im laufenden Monat ein.'
            : 'Dieser Eintrag entsteht aus dem Monatsplan (Spende, feste Kosten oder Ausgleich) und lässt sich hier nicht ändern.'}
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <Seg label="Art des Eintrags" value={kind} options={accounts.length > 1 ? [...KINDS, TRANSFER] : KINDS} onChange={chooseKind} full />

          <section className="card">
            <div className="amount-row">
              <AmountField label="Betrag" cents={amount} onCents={setAmount} big />
              {!several && (kind === 'expense' || kind === 'income') && mainId && (
                <Seg
                  label={kind === 'expense' ? 'Bezahlt mit' : 'Eingegangen'}
                  value={where}
                  options={[
                    { value: CASH, label: 'Bar' },
                    { value: mainId, label: 'Konto' },
                  ]}
                  onChange={setWhere}
                  compact
                />
              )}
            </div>
            {several && (kind === 'expense' || kind === 'income') && (
              <AccountChoice
                label={kind === 'expense' ? 'Bezahlt mit' : 'Eingegangen'}
                id="where-label"
                options={[{ value: CASH, label: 'Bar' }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]}
                value={where}
                onChange={setWhere}
              />
            )}
            {several && (kind === 'withdrawal' || kind === 'transfer') && (
              <AccountChoice
                label={kind === 'withdrawal' ? 'Von welchem Konto' : 'Von'}
                id="from-label"
                options={accounts.map((a) => ({ value: a.id, label: a.name }))}
                value={fromAccount}
                onChange={(v) => {
                  setWhere(v);
                  if (v === toId) setToId(undefined);
                }}
              />
            )}
            {kind === 'transfer' && (
              <AccountChoice
                label="Auf"
                id="to-label"
                options={accounts.filter((a) => a.id !== fromAccount).map((a) => ({ value: a.id, label: a.name }))}
                value={toId}
                onChange={setToId}
              />
            )}
            {kind === 'withdrawal' && (
              <p className="field-hint">{several ? 'In den Geldbeutel.' : 'Vom Konto in den Geldbeutel.'} Das ist keine Ausgabe; kein Topf wird berührt.</p>
            )}
            {kind === 'transfer' && <p className="field-hint">Von einem Konto auf ein anderes. Das ist keine Ausgabe; kein Topf wird berührt.</p>}

            {kind === 'expense' && (
              <div className="field">
                <span className="field-label" id="pot-label">
                  Topf
                </span>
                <div className="choice-grid" role="group" aria-labelledby="pot-label">
                  {running.map((p) => (
                    <button key={p.id} type="button" aria-pressed={potId === p.id} onClick={() => setPotId(p.id)}>
                      {p.name}
                    </button>
                  ))}
                </div>
                {saving.length > 0 && (
                  <>
                    <span className="field-label" id="saved-label" style={{ marginTop: 10 }}>
                      Aus dem Zurückgelegten
                    </span>
                    <div className="choice-grid" role="group" aria-labelledby="saved-label">
                      {saving.map((p) => (
                        <button key={p.id} type="button" aria-pressed={potId === p.id} onClick={() => setPotId(p.id)}>
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="field">
              <label htmlFor="note">{kind === 'income' ? 'Woher (freiwillig)' : kind === 'transfer' ? 'Notiz (freiwillig)' : 'Wofür (freiwillig)'}</label>
              <input id="note" className="input" value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" enterKeyHint="done" />
            </div>
            <div className="field">
              <label htmlFor="date">Tag</label>
              <input id="date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              {date.slice(0, 7) !== month.id && isValidIsoDate(date) && (
                <p className="field-hint">Der Eintrag zählt zum {monthName(month.id)}, dem Monat, der gerade läuft.</p>
              )}
            </div>
          </section>

          {(potHint || effect) && (
            <p className="hint">
              {potHint}{' '}
              {effect && draft && effectText(draft, effect, several, (a) => accountLabel(h, a))}
              {kind === 'income' && ' Eine Einnahme bleibt bis zum Abschluss unverteilt.'}
            </p>
          )}

          <button type="submit" className="btn primary wide" disabled={!valid || busy}>
            {editing ? 'Änderung speichern' : BUTTON[kind]}
          </button>
          {editing && (
            <div className="button-row">
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  if (!ask('Diesen Eintrag löschen?')) return;
                  if (await act((x) => deleteBooking(x, editing.id), 'Gelöscht')) void navigate(-1);
                }}
              >
                Eintrag löschen
              </button>
            </div>
          )}
        </form>
      )}
    </>
  );
}

/** One sentence: how much is left where the entry touches. */
function effectText(
  b: Booking,
  after: { accounts: Record<string, Cents>; cash: Cents },
  several: boolean,
  name: (id: string | undefined) => string,
): string {
  const acc = (id: string | undefined) => formatEuro(after.accounts[id ?? ''] ?? 0);
  if (several) {
    const parts = tillEffect(b).accounts.map(([id]) => `${name(id)} ${acc(id)}`);
    if (b.kind === 'withdrawal' || (b.kind !== 'transfer' && b.till === 'cash')) parts.push(`Geldbeutel ${formatEuro(after.cash)}`);
    return `Danach: ${parts.join(', ')}.`;
  }
  if (b.kind === 'withdrawal') return `Auf dem Konto bleiben ${acc(b.accountId)}, im Geldbeutel sind dann ${formatEuro(after.cash)}.`;
  const verb = b.kind === 'expense' ? 'bleiben' : 'sind dann';
  return b.till === 'cash' ? `Im Geldbeutel ${verb} ${formatEuro(after.cash)}.` : `Auf dem Konto ${verb} ${acc(b.accountId)}.`;
}
