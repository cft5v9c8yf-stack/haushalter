import { ask } from '../../app/ask';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useAct } from '../../app/useAct';
import { nowIso, useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { addBooking, deleteBooking, updateBooking, type BookingInput } from '../../domain/actions';
import { formatLong, isValidIsoDate, monthName } from '../../domain/dates';
import { balances, monthlyPots, openMonth, potRest, savingsBalance, savingsPots } from '../../domain/ledger';
import type { BookingKind, Till } from '../../domain/model';
import { formatEuro, type Cents } from '../../domain/money';
import { AmountField, Seg } from '../../ui/bits';
import { PageHead } from '../../ui/PageHeader';

const KINDS = [
  { value: 'expense', label: 'Ausgabe' },
  { value: 'income', label: 'Einnahme' },
  { value: 'withdrawal', label: 'Abheben' },
] as const;

const TILLS = [
  { value: 'cash', label: 'Bar' },
  { value: 'account', label: 'Konto' },
] as const;

const BUTTON: Record<BookingKind, string> = {
  expense: 'Ausgabe eintragen',
  income: 'Einnahme eintragen',
  withdrawal: 'Abhebung eintragen',
};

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
  const [till, setTill] = useState<Till>(editing?.till ?? 'cash');
  // From a pot's page the pot comes along preselected.
  const passed = (useLocation().state as { potId?: string } | null)?.potId;
  const [potId, setPotId] = useState<string | undefined>(editing?.potId ?? passed);
  const [note, setNote] = useState(editing?.note ?? '');
  const [date, setDate] = useState(editing?.date ?? today);
  const [busy, setBusy] = useState(false);

  const running = monthlyPots(h);
  const saving = savingsPots(h);
  const pot = potId ? h.pots.find((p) => p.id === potId) : undefined;
  const valid = amount !== null && amount > 0 && isValidIsoDate(date) && (kind !== 'expense' || !!pot);

  // What the entry would leave behind, said before it is made.
  const effect = useMemo(() => {
    if (!month || amount === null || amount <= 0) return null;
    const b = balances(h);
    // When changing, take the old entry out first.
    const old = editing;
    let account = b.account;
    let cash = b.cash;
    if (old) {
      const sign = old.kind === 'expense' ? 1 : -1;
      if (old.kind === 'withdrawal') {
        account += old.amount;
        cash -= old.amount;
      } else if (old.till === 'account') account += sign * old.amount;
      else cash += sign * old.amount;
    }
    if (kind === 'withdrawal') return { account: account - amount, cash: cash + amount };
    const delta = kind === 'expense' ? -amount : amount;
    return till === 'account' ? { account: account + delta, cash } : { account, cash: cash + delta };
  }, [h, month, amount, kind, till, editing]);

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
    const input: BookingInput = { date, amount, kind, till, potId: kind === 'expense' ? potId : undefined, note };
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
          <Seg label="Art des Eintrags" value={kind} options={KINDS} onChange={setKind} full />

          <section className="card">
            <div className="amount-row">
              <AmountField label="Betrag" cents={amount} onCents={setAmount} big />
              {kind !== 'withdrawal' && (
                <Seg label={kind === 'expense' ? 'Bezahlt mit' : 'Eingegangen'} value={till} options={TILLS} onChange={setTill} compact />
              )}
            </div>
            {kind === 'withdrawal' && <p className="field-hint">Vom Konto in den Geldbeutel. Das ist keine Ausgabe; kein Topf wird berührt.</p>}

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
              <label htmlFor="note">{kind === 'income' ? 'Woher (freiwillig)' : 'Wofür (freiwillig)'}</label>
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
              {effect &&
                (kind === 'withdrawal'
                  ? `Auf dem Konto bleiben ${formatEuro(effect.account)}, im Geldbeutel sind dann ${formatEuro(effect.cash)}.`
                  : till === 'cash'
                    ? `Im Geldbeutel ${kind === 'expense' ? 'bleiben' : 'sind dann'} ${formatEuro(effect.cash)}.`
                    : `Auf dem Konto ${kind === 'expense' ? 'bleiben' : 'sind dann'} ${formatEuro(effect.account)}.`)}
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
