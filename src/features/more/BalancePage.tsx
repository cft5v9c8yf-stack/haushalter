import { useState } from 'react';
import { Link } from 'react-router';
import { useAct } from '../../app/useAct';
import { nowIso, useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { addMonths, monthName } from '../../domain/dates';
import { addAccount, renameAccount, setAccountArchived, setMainAccount } from '../../domain/actions';
import { activeAccounts, balances, bufferPot, checksum, lastClosedMonth, mainAccount, openMonth } from '../../domain/ledger';
import type { Account } from '../../domain/model';
import { formatEuro, type Cents } from '../../domain/money';
import { reconcile } from '../../domain/monthFlow';
import { AmountField, Sheet } from '../../ui/bits';
import { Icon } from '../../ui/Icons';
import { PageHead } from '../../ui/PageHeader';
import { CASH_KEY, tillRows, toBalances, typedFromApp, type TillRow, type Typed } from '../month/tills';
import { WALLET_PARAM } from './CashBookPage';

function Row({ label, cents, total }: { label: string; cents: Cents; total?: boolean }) {
  return (
    <div className={`kv${total ? ' total' : ''}`}>
      <span>{label}</span>
      <span className="num">{formatEuro(cents)}</span>
    </div>
  );
}

export function BalancePage() {
  const h = useHousehold();
  const c = checksum(h);
  const month = openMonth(h);
  const next = !month ? lastClosedMonth(h) : undefined;
  const [sheet, setSheet] = useState(false);
  const [account, setAccount] = useState<string | 'new' | null>(null);
  const b = balances(h);
  const main = mainAccount(h);
  const all = activeAccounts(h, true);
  const several = all.length > 1;
  const konto = several ? 'den Konten' : 'dem Konto';

  return (
    <>
      <PageHead title="Kontostand" line="Was da ist und wofür es bestimmt ist" back={{ to: '/mehr', label: 'Mehr' }} />
      <section className="card">
        <div className="label-caps">Auf {several ? 'den Konten' : 'dem Konto'} und in bar</div>
        <div className="big-sum">{formatEuro(c.holdings)}</div>
        {tillRows(h).map((r) => (
          <Row key={r.key} label={r.label} cents={r.app} />
        ))}
        {c.expected !== 0 && <Row label="Dazu erwartet, noch nicht eingegangen" cents={c.expected} />}
      </section>

      <h2>Kassenbuch</h2>
      <section className="list" aria-label="Kassenbuch">
        {tillRows(h).map((r) => (
          <Link key={r.key} className="list-row" to={`/mehr/kontostand/${r.key === CASH_KEY ? WALLET_PARAM : r.key}`}>
            <span className="list-main">
              <span className="list-title">{r.label}</span>
              <span className="list-meta">Einnahmen, Ausgaben und Saldo, Monat für Monat</span>
            </span>
            <Icon name="chevronRight" plain />
          </Link>
        ))}
      </section>

      <h2>Wofür es bestimmt ist</h2>
      <section className="card">
        <Row label="Zurückgelegt" cents={c.saved} />
        {month ? (
          <>
            <Row label="In den Töpfen" cents={c.rests} />
            {c.openFixed !== 0 && <Row label="Feste Kosten, noch nicht abgebucht" cents={c.openFixed} />}
            {c.openGiving !== 0 && <Row label="Spende, noch nicht gegeben" cents={c.openGiving} />}
            {c.free !== 0 && <Row label="Noch nicht verteilt" cents={c.free} />}
          </>
        ) : (
          <>
            <Row label="Mitgenommen in die Töpfe" cents={c.carried} />
            {next && <Row label={`Für ${monthName(addMonths(next.id, 1))} zu verteilen`} cents={c.free} />}
          </>
        )}
        <Row label="Zusammen" cents={c.allocated} total />
      </section>
      <p className="hint">
        {c.diff === 0
          ? `Es geht auf: Jeder Euro auf ${konto} und in bar hat seinen Platz.`
          : `Es bleibt ein Unterschied von ${formatEuro(c.diff)}. Das sollte nicht sein; gleich ${several ? 'Konten' : 'Konto'} und Bargeld ab.`}
      </p>

      {month && (
        <>
          <button type="button" className="btn wide" onClick={() => setSheet(true)}>
            {several ? 'Konten' : 'Konto'} und Bargeld abgleichen
          </button>
          <p className="footnote">Wenn {several ? 'ein Kontoauszug' : 'der Kontoauszug'} oder das Bargeld nicht zur App passt, wird der Unterschied unter {bufferPot(h)?.name ?? 'Unvorhergesehenes'} ausgeglichen.</p>
        </>
      )}
      <h2>Konten</h2>
      <section className="list" aria-label="Konten">
        {all.map((a) => (
          <div key={a.id} className="list-row">
            <button type="button" className="list-main link-like" onClick={() => setAccount(a.id)}>
              <span className="list-title">{a.name}</span>
              {(a.archived || (a.id === main?.id && several)) && (
                <span className="list-meta">{a.archived ? 'abgelegt' : 'Hauptkonto: Spende und feste Kosten'}</span>
              )}
            </button>
            <span className="list-end num">{formatEuro(b.accounts[a.id] ?? 0)}</span>
          </div>
        ))}
      </section>
      <button type="button" className="btn wide" onClick={() => setAccount('new')}>
        <Icon name="plus" plain /> Konto hinzufügen
      </button>

      {sheet && <ReconcileSheet rows={tillRows(h)} onClose={() => setSheet(false)} />}
      {account && (
        <AccountSheet account={account === 'new' ? undefined : all.find((a) => a.id === account)} onClose={() => setAccount(null)} />
      )}
    </>
  );
}

function ReconcileSheet({ rows, onClose }: { rows: TillRow[]; onClose: () => void }) {
  const act = useAct();
  const today = useToday();
  const [typed, setTyped] = useState<Typed>(() => typedFromApp(rows));
  const actual = toBalances(rows, typed);
  const diff = rows.reduce((d, r) => d + (typed[r.key] ?? r.app) - r.app, 0);
  return (
    <Sheet title="Abgleichen" onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!actual) return;
          if (await act((x) => reconcile(x, actual, today, nowIso()), diff === 0 ? 'Stimmt überein' : 'Ausgeglichen')) onClose();
        }}
      >
        {rows.map((r) => (
          <AmountField
            key={r.key}
            label={`${r.label} tatsächlich`}
            cents={typed[r.key] ?? null}
            onCents={(c) => setTyped((t) => ({ ...t, [r.key]: c }))}
            allowNegative={r.allowNegative}
            hint={`Laut App ${formatEuro(r.app)}`}
          />
        ))}
        <button type="submit" className="btn primary wide" style={{ marginTop: 14 }} disabled={!actual}>
          {diff === 0 ? 'Stimmt überein' : `Unterschied von ${formatEuro(diff)} ausgleichen`}
        </button>
      </form>
    </Sheet>
  );
}

function AccountSheet({ account, onClose }: { account?: Account; onClose: () => void }) {
  const h = useHousehold();
  const act = useAct();
  const today = useToday();
  const [name, setName] = useState(account?.name ?? '');
  const [balance, setBalance] = useState<Cents | null>(account ? null : 0);
  const month = openMonth(h);
  const isMain = account && mainAccount(h)?.id === account.id;
  const onIt = account ? (balances(h).accounts[account.id] ?? 0) : 0;
  const several = activeAccounts(h).length > 1;

  if (!account)
    return (
      <Sheet title="Konto hinzufügen" onClose={onClose}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (balance === null) return;
            if (await act((x) => addAccount(x, { name, balance, date: today }, nowIso()).household, 'Konto angelegt')) onClose();
          }}
        >
          <div className="field">
            <label htmlFor="account-name">Name</label>
            <input id="account-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
          </div>
          <AmountField
            label="Kontostand heute"
            cents={balance}
            onCents={setBalance}
            allowNegative
            hint={
              month
                ? `Was schon darauf liegt, kommt im ${monthName(month.id)} zu „Noch nicht verteilt“.`
                : 'Gerade läuft kein Monat. Ein Konto mit Geld darauf legst du an, wenn der nächste Monat freigegeben ist.'
            }
          />
          <button type="submit" className="btn primary wide" style={{ marginTop: 14 }} disabled={!name.trim() || balance === null}>
            Konto anlegen
          </button>
        </form>
      </Sheet>
    );

  return (
    <Sheet title={account.name} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act((x) => renameAccount(x, account.id, name), 'Geändert')) onClose();
        }}
      >
        <div className="field">
          <label htmlFor="account-name">Name</label>
          <input id="account-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </div>
        <button type="submit" className="btn primary wide" style={{ marginTop: 14 }} disabled={!name.trim() || name.trim() === account.name}>
          Namen speichern
        </button>
      </form>
      <div className="button-row" style={{ marginTop: 14 }}>
        {!account.archived && several && !isMain && (
          <button type="button" className="btn" onClick={async () => (await act((x) => setMainAccount(x, account.id), 'Hauptkonto geändert')) && onClose()}>
            Zum Hauptkonto machen
          </button>
        )}
        {!account.archived && several && (
          <button type="button" className="btn" onClick={async () => (await act((x) => setAccountArchived(x, account.id, true), 'Abgelegt')) && onClose()}>
            Konto ablegen
          </button>
        )}
        {account.archived && (
          <button type="button" className="btn" onClick={async () => (await act((x) => setAccountArchived(x, account.id, false), 'Wieder geführt')) && onClose()}>
            Wieder führen
          </button>
        )}
      </div>
      {!account.archived && several && (
        <p className="footnote">
          {isMain ? 'Vom Hauptkonto gehen Spende und feste Kosten ab. ' : ''}
          {onIt !== 0
            ? `Ablegen geht, wenn das Konto leer ist. Buche die ${formatEuro(onIt)} zuerst um.`
            : 'Ein abgelegtes Konto erscheint nicht mehr beim Eintragen; seine Einträge bleiben.'}
        </p>
      )}
    </Sheet>
  );
}
