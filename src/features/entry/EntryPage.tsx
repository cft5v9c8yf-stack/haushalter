import { useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useToast } from '../../app/Toast';
import { useAct } from '../../app/useAct';
import { useEscape } from '../../app/useKeys';
import { nowIso, useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { addBooking, deleteBooking, restoreBooking, updateBooking, type BookingInput } from '../../domain/actions';
import { addDays, formatMedium, isValidIsoDate, monthName } from '../../domain/dates';
import { accountLabel, activeAccounts, balances, expectedStatus, mainAccount, monthlyPots, openMonth, potRest, savingsBalance, savingsPots, tillEffect } from '../../domain/ledger';
import type { Booking, BookingKind } from '../../domain/model';
import { formatEuro, formatEuroShort, type Cents } from '../../domain/money';
import { suggestTags } from '../../domain/tags';
import { AmountField, Seg } from '../../ui/bits';
import { Icon } from '../../ui/Icons';
import { TagField } from '../../ui/TagField';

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
  refund: 'Erstattung eintragen',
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
  const toast = useToast();
  const navigate = useNavigate();
  const { id } = useParams();
  const editing = id ? h.bookings.find((b) => b.id === id) : undefined;
  const month = openMonth(h);

  const state = useLocation().state as { potId?: string; expectedId?: string } | null;
  // From Heute or the month: an expected income comes along.
  const coming = month && state?.expectedId ? (month.expected ?? []).find((e) => e.id === state.expectedId) : undefined;
  const [kind, setKind] = useState<BookingKind>(editing?.kind ?? (coming ? 'income' : 'expense'));
  const [amount, setAmount] = useState<Cents | null>(editing ? editing.amount : (coming?.amount ?? null));
  const [expectedId, setExpectedId] = useState<string>(editing?.expectedId ?? coming?.id ?? '');
  const accounts = activeAccounts(h);
  const several = activeAccounts(h, true).length > 1;
  const mainId = mainAccount(h)?.id;
  // Expense and income: the wallet or an account. Withdrawal and transfer: the account it comes from.
  const [where, setWhere] = useState<string>(
    editing
      ? editing.kind !== 'withdrawal' && editing.kind !== 'transfer' && editing.till === 'cash'
        ? CASH
        : (editing.accountId ?? mainId ?? CASH)
      : coming
        ? (mainId ?? CASH)
        : CASH,
  );
  const [toPicked, setToId] = useState<string | undefined>(editing?.toAccountId);
  // From a pot's page the pot comes along preselected.
  const [potId, setPotId] = useState<string | undefined>(editing?.potId ?? state?.potId);
  const [note, setNote] = useState(editing?.note ?? coming?.note ?? '');
  // Expense and refund: what it was for, as tags; and what is typed for the next one.
  const [tags, setTags] = useState<string[]>(editing?.tags ?? []);
  const [tagText, setTagText] = useState('');
  // Expected incomes still to come (and the one this entry brings in).
  const expectedChoices = month
    ? expectedStatus(h, month).filter((x) => x.state === 'open' || (editing && x.booking?.id === editing.id))
    : [];
  const [date, setDate] = useState(editing?.date ?? today);
  const [busy, setBusy] = useState(false);

  const running = monthlyPots(h);
  const saving = savingsPots(h);
  const pot = potId ? h.pots.find((p) => p.id === potId) : undefined;
  const fromAccount = where === CASH ? mainId : where;
  // With only one account to transfer to, it is chosen already.
  const targets = accounts.filter((a) => a.id !== fromAccount);
  const toId = toPicked && toPicked !== fromAccount ? toPicked : targets.length === 1 ? targets[0]!.id : undefined;
  // Expense, income and refund go from or to the wallet or an account.
  const inOut = kind === 'expense' || kind === 'income' || kind === 'refund';
  const toPot = kind === 'expense' || kind === 'refund';
  const tagged = toPot;
  // What is still missing, said where it is missing once the button was tapped (never a greyed-out button).
  const missing: { where: 'amount' | 'pot' | 'from' | 'to' | 'date'; text: string } | null =
    amount === null || amount <= 0
      ? { where: 'amount', text: 'Gib einen Betrag ein.' }
      : toPot && !pot
        ? { where: 'pot', text: kind === 'refund' ? 'Wähle den Topf, in den die Erstattung zurückgeht.' : 'Wähle den Topf, aus dem die Ausgabe geht.' }
        : !inOut && !fromAccount
          ? { where: 'from', text: 'Wähle das Konto, von dem das Geld kommt.' }
          : kind === 'transfer' && (!toId || toId === fromAccount)
            ? { where: 'to', text: 'Wähle das Konto, auf das das Geld geht.' }
            : !isValidIsoDate(date)
              ? { where: 'date', text: 'Wähle einen Tag.' }
              : null;
  const valid = missing === null;
  const [tried, setTried] = useState(false);
  const shown = tried ? missing : null;

  const chooseKind = (k: BookingKind) => {
    setKind(k);
    // A new income mostly comes to the account, a new expense is mostly paid in cash.
    if (!editing && mainId && k === 'income' && where === CASH) setWhere(mainId);
    if (!editing && k === 'expense' && where === mainId && !several) setWhere(CASH);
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

  // The window closes back to where it was opened from; opened directly, to "Heute".
  const close = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) void navigate(-1);
    else void navigate('/', { replace: true });
  };
  useEscape(close);
  const head = (title: string | null, beside?: ReactNode) => (
    <div className="window-head">
      <button type="button" className="icon-btn" aria-label="Schließen" onClick={close}>
        <Icon name="close" plain />
      </button>
      {title ? <h1 className="window-title">{title}</h1> : <h1 className="visually-hidden">Eintragen</h1>}
      {beside}
    </div>
  );

  if (!month) {
    return (
      <>
        {head('Eintragen')}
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
        {head('Eintrag')}
        <p className="hint">Diesen Eintrag gibt es nicht mehr.</p>
      </>
    );
  }
  const locked = editing && editing.month !== month.id;
  const special = editing && (editing.fixedCostId || editing.giving || editing.adjustment);

  let potHint: string | null = null;
  if (kind === 'refund' && pot && amount !== null && amount > 0) {
    const before =
      (pot.kind === 'monthly' ? potRest(h, month, pot.id) : savingsBalance(h, pot.id)) -
      (editing?.potId === pot.id && editing.kind === 'refund' ? editing.amount : 0);
    potHint =
      pot.kind === 'monthly'
        ? `Im Topf ${pot.name} sind dann ${formatEuro(before + amount)} übrig. Die Erstattung bleibt nicht unverteilt; sie geht in den Topf zurück.`
        : `In ${pot.name} liegen dann ${formatEuro(before + amount)}. Die Erstattung bleibt nicht unverteilt; sie geht dorthin zurück.`;
  }
  if (kind === 'expense' && pot && amount !== null && amount > 0) {
    const before =
      pot.kind === 'monthly'
        ? potRest(h, month, pot.id) + (editing?.potId === pot.id && editing.kind === 'expense' ? editing.amount : 0)
        : savingsBalance(h, pot.id) + (editing?.potId === pot.id && editing.kind === 'expense' ? editing.amount : 0);
    const after = before - amount;
    potHint =
      pot.kind === 'monthly'
        ? `Im Topf ${pot.name} sind noch ${formatEuro(before)}, danach ${after >= 0 ? formatEuro(after) : `${formatEuro(-after)} über dem Plan`}.`
        : after >= 0
          ? `In ${pot.name} liegen noch ${formatEuro(before)}, danach ${formatEuro(after)}.`
          : `In ${pot.name} liegen nur ${formatEuro(Math.max(0, before))}. Damit wäre ${formatEuro(-after)} mehr ausgegeben, als zurückgelegt ist; beim nächsten Planen kannst du es wieder zurücklegen.`;
  }

  const submit = async () => {
    if (busy) return;
    if (!valid || amount === null) {
      setTried(true);
      // To the place where something is missing.
      window.setTimeout(() => {
        const el = document.querySelector<HTMLElement>('.entry-form [data-missing="true"]');
        el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
        (el?.matches('input') ? el : el?.querySelector<HTMLElement>('input, button'))?.focus({ preventScroll: true });
      });
      return;
    }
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
              potId: toPot ? potId : undefined,
              expectedId: kind === 'income' && expectedId ? expectedId : undefined,
              ...(tagged ? { tags: [...tags, tagText] } : { note }),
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

  const kindSeg = (
    <Seg label="Art des Eintrags" value={kind === 'refund' ? 'income' : kind} options={accounts.length > 1 ? [...KINDS, TRANSFER] : KINDS} onChange={chooseKind} full />
  );
  const noteLabel = kind === 'income' || kind === 'refund' ? 'Woher (freiwillig)' : kind === 'transfer' ? 'Notiz (freiwillig)' : 'Wofür (freiwillig)';
  const dayText = date === today ? 'Heute' : date === addDays(today, -1) ? 'Gestern' : isValidIsoDate(date) ? formatMedium(date) : 'Tag wählen';
  const submitLabel = editing ? 'Änderung speichern' : kind === 'expense' && pot ? `In „${pot.name}“ eintragen` : BUTTON[kind];
  const potLine = (p: { id: string; kind: string }) => {
    if (p.kind !== 'monthly') return `zurückgelegt ${formatEuroShort(savingsBalance(h, p.id))}`;
    const rest = potRest(h, month, p.id);
    return rest >= 0 ? `noch ${formatEuroShort(rest)}` : `${formatEuroShort(-rest)} über dem Plan`;
  };

  return (
    <>
      {editing ? head('Eintrag ändern') : head(null, kindSeg)}
      {locked || special ? (
        <p className="hint">
          {locked
            ? 'Dieser Eintrag gehört zu einem abgeschlossenen Monat. Eine Korrektur trägst du als neuen Eintrag im laufenden Monat ein.'
            : 'Dieser Eintrag entsteht aus dem Monatsplan (Spende, feste Kosten oder Ausgleich) und lässt sich hier nicht ändern.'}
        </p>
      ) : (
        <form
          className="entry-form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {editing && kindSeg}

          <div className="entry-amount" data-missing={shown?.where === 'amount' || undefined}>
            <AmountField label="Betrag" cents={amount} onCents={setAmount} big hideLabel autoFocus={!editing && amount === null} missing={shown?.where === 'amount'} />
            {shown?.where === 'amount' && <p className="field-error">{shown.text}</p>}
            {!several && inOut && mainId && (
              <Seg
                label={kind === 'expense' ? 'Bezahlt mit' : 'Eingegangen'}
                value={where}
                options={
                  kind === 'expense'
                    ? [
                        { value: CASH, label: 'Bar' },
                        { value: mainId, label: 'Konto' },
                      ]
                    : [
                        { value: mainId, label: 'Aufs Konto' },
                        { value: CASH, label: 'Bar' },
                      ]
                }
                onChange={setWhere}
                compact
              />
            )}
          </div>
          {several && inOut && (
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
            <p className="field-hint">Vom Konto zum Bargeld. Das ist keine Ausgabe; kein Topf wird berührt.</p>
          )}
          {kind === 'transfer' && <p className="field-hint">Von einem Konto auf ein anderes. Das ist keine Ausgabe; kein Topf wird berührt.</p>}

          {kind === 'income' && expectedChoices.length > 0 && (
            <AccountChoice
              label="Ist das eine erwartete Einnahme?"
              id="expected-label"
              options={[
                ...expectedChoices.map((x) => ({ value: x.item.id, label: `${x.item.note} · ${formatEuro(x.item.amount)}` })),
                { value: '', label: 'Nein, eine andere' },
              ]}
              value={expectedId}
              onChange={(v) => {
                setExpectedId(v);
                const item = expectedChoices.find((x) => x.item.id === v)?.item;
                if (item && amount === null) setAmount(item.amount);
                if (item && !note.trim()) setNote(item.note);
              }}
            />
          )}
          {(kind === 'income' || kind === 'refund') && (
            <div className="inline-choice">
              <span aria-hidden="true">Ist das eine Erstattung?</span>
              <Seg
                label="Ist das eine Erstattung?"
                value={kind}
                options={[
                  { value: 'income', label: 'Nein' },
                  { value: 'refund', label: 'Ja' },
                ]}
                onChange={(v) => setKind(v)}
                compact
              />
            </div>
          )}
          {kind === 'refund' && <p className="field-hint">Geld, das für etwas Gekauftes zurückkommt, etwa für zurückgegebene Ware. Es geht in den Topf zurück, aus dem es ausgegeben wurde.</p>}

          {toPot && (
            <div className="field">
              <span className="field-label" id="pot-label">
                {kind === 'refund' ? 'Zurück in den Topf' : 'Aus welchem Topf?'}
              </span>
              <div className="choice-grid pot-pick" role="group" aria-labelledby="pot-label" data-missing={shown?.where === 'pot' || undefined}>
                {[...running, ...saving].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={p.kind === 'monthly' ? undefined : 'is-saved'}
                    aria-pressed={potId === p.id}
                    aria-label={p.name}
                    aria-describedby={`pot-line-${p.id}`}
                    onClick={() => setPotId(p.id)}
                  >
                    {p.name}
                    <small id={`pot-line-${p.id}`}>{potLine(p)}</small>
                  </button>
                ))}
              </div>
              {shown?.where === 'pot' && <p className="field-error">{shown.text}</p>}
            </div>
          )}

          <div className="entry-extras">
            <label className="date-chip">
              <Icon name="calendar" plain />
              <span>{dayText}</span>
              <input
                aria-label="Tag"
                type="date"
                min={h.settings.openedOn}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                onClick={(e) => {
                  try {
                    e.currentTarget.showPicker?.();
                  } catch {
                    // Not offered everywhere: the field opens by itself.
                  }
                }}
              />
            </label>
            {tagged ? (
              <TagField
                id="tags"
                label={kind === 'refund' ? 'Woher (freiwillig)' : 'Wofür (freiwillig)'}
                placeholder={kind === 'refund' ? 'Woher, z. B. Aldi' : 'Wofür, z. B. Aldi'}
                tags={tags}
                text={tagText}
                suggestions={suggestTags(h, tagText, tags, potId)}
                onTags={setTags}
                onText={setTagText}
              />
            ) : (
              <label className="entry-note">
                <span className="visually-hidden">{noteLabel}</span>
                <input id="note" className="input" placeholder={noteLabel} value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" enterKeyHint="done" />
              </label>
            )}
          </div>
          {date.slice(0, 7) !== month.id && isValidIsoDate(date) && (
            <p className="field-hint">
              {date.slice(0, 7) < month.id
                ? `Der Eintrag zählt zum ${monthName(month.id)}; der ${monthName(date.slice(0, 7))} ist schon abgeschlossen.`
                : `Der Eintrag zählt zum ${monthName(month.id)}, dem Monat, der gerade läuft.`}
            </p>
          )}

          {(potHint || effect) && (
            <p className="field-hint entry-hint">
              {potHint}{' '}
              {effect && draft && effectText(draft, effect, several, (a) => accountLabel(h, a))}
              {kind === 'income' && expectedNote(expectedChoices.find((x) => x.item.id === expectedId)?.item.amount, amount)}
            </p>
          )}

          {shown && shown.where !== 'amount' && shown.where !== 'pot' && (
            <p className="field-error" data-missing="true">
              {shown.text}
            </p>
          )}
          <button type="submit" className="btn primary wide" disabled={busy}>
            {submitLabel}
          </button>
          {editing && (
            <div className="button-row">
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  // No question first: the message offers to take it back.
                  const removed = editing;
                  if (!(await act((x) => deleteBooking(x, removed.id)))) return;
                  toast('Eintrag gelöscht', { label: 'Rückgängig', run: () => void act((x) => restoreBooking(x, removed), 'Wiederhergestellt') });
                  void navigate(-1);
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
    if (b.kind === 'withdrawal' || (b.kind !== 'transfer' && b.till === 'cash')) parts.push(`Bargeld ${formatEuro(after.cash)}`);
    return `Danach: ${parts.join(', ')}.`;
  }
  if (b.kind === 'withdrawal') return `Auf dem Konto bleiben ${acc(b.accountId)}, an Bargeld hast du dann ${formatEuro(after.cash)}.`;
  const verb = b.kind === 'expense' ? 'bleiben' : 'sind dann';
  return b.till === 'cash' ? `In bar ${verb} ${formatEuro(after.cash)}.` : `Auf dem Konto ${verb} ${acc(b.accountId)}.`;
}

/** What an income does to "noch nicht verteilt": an expected one only by its difference. */
function expectedNote(expected: Cents | undefined, amount: Cents | null): string {
  if (expected === undefined) return ' Eine Einnahme bleibt bis zum Abschluss unverteilt.';
  const diff = (amount ?? 0) - expected;
  if (diff === 0) return ' Sie ist schon verteilt.';
  return diff > 0
    ? ` Sie ist schon verteilt; die ${formatEuro(diff)} mehr bleiben bis zum Abschluss unverteilt.`
    : ` Sie ist schon verteilt; die ${formatEuro(-diff)} weniger fehlen dann in „Noch nicht verteilt“.`;
}
