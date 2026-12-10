import { useState } from 'react';
import { useAct } from '../../app/useAct';
import { nowIso, useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { addMonths, monthName } from '../../domain/dates';
import { bufferPot, checksum, lastClosedMonth, openMonth } from '../../domain/ledger';
import { formatEuro, type Cents } from '../../domain/money';
import { reconcile } from '../../domain/monthFlow';
import { AmountField, Sheet } from '../../ui/bits';
import { PageHead } from '../../ui/PageHeader';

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

  return (
    <>
      <PageHead title="Kontostand" line="Was da ist und wofür es bestimmt ist" back={{ to: '/mehr', label: 'Mehr' }} />
      <section className="card">
        <div className="label-caps">Auf Konto und im Geldbeutel</div>
        <div className="big-sum">{formatEuro(c.holdings)}</div>
        <Row label="Konto" cents={c.account} />
        <Row label="Geldbeutel" cents={c.cash} />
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
          ? 'Es geht auf: Jeder Euro auf dem Konto und im Geldbeutel hat seinen Platz.'
          : `Es bleibt ein Unterschied von ${formatEuro(c.diff)}. Das sollte nicht sein; gleich Konto und Geldbeutel ab.`}
      </p>

      {month && (
        <>
          <button type="button" className="btn wide" onClick={() => setSheet(true)}>
            Konto und Geldbeutel abgleichen
          </button>
          <p className="footnote">Wenn der Kontoauszug oder der Geldbeutel nicht zur App passt, wird der Unterschied unter {bufferPot(h)?.name ?? 'Unvorhergesehenes'} ausgeglichen.</p>
        </>
      )}
      {sheet && <ReconcileSheet account={c.account} cash={c.cash} onClose={() => setSheet(false)} />}
    </>
  );
}

function ReconcileSheet({ account, cash, onClose }: { account: Cents; cash: Cents; onClose: () => void }) {
  const act = useAct();
  const today = useToday();
  const [a, setA] = useState<Cents | null>(account);
  const [b, setB] = useState<Cents | null>(cash);
  const diff = (a ?? account) - account + ((b ?? cash) - cash);
  return (
    <Sheet title="Abgleichen" onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (a === null || b === null) return;
          if (await act((x) => reconcile(x, { account: a, cash: b }, today, nowIso()), diff === 0 ? 'Stimmt überein' : 'Ausgeglichen')) onClose();
        }}
      >
        <AmountField label="Konto tatsächlich" cents={a} onCents={setA} allowNegative hint={`Laut App ${formatEuro(account)}`} />
        <AmountField label="Geldbeutel tatsächlich" cents={b} onCents={setB} hint={`Laut App ${formatEuro(cash)}`} />
        <button type="submit" className="btn primary wide" style={{ marginTop: 14 }} disabled={a === null || b === null}>
          {diff === 0 ? 'Stimmt überein' : `Unterschied von ${formatEuro(diff)} ausgleichen`}
        </button>
      </form>
    </Sheet>
  );
}
