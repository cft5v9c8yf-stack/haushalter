/**
 * A loan or instalment plan at a glance: a bar of what is repaid and what is
 * open, and the figures. Documentation only: no target, no celebration.
 */
import { useState, type ReactNode } from 'react';
import { useAct } from '../../app/useAct';
import { setLoanOpen } from '../../domain/actions';
import { monthLong } from '../../domain/dates';
import type { LoanStatus } from '../../domain/ledger';
import { formatEuro, formatEuroShort, type Cents } from '../../domain/money';
import { AmountField, Sheet } from '../../ui/bits';

export function LoanBar({ repaid, open }: { repaid: Cents; open: Cents }) {
  const total = repaid + open;
  const pct = total <= 0 ? 0 : (repaid / total) * 100;
  return (
    <div className="loan-bar" role="img" aria-label={`Abbezahlt ${formatEuro(repaid)}, offen ${formatEuro(open)}`}>
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

export function LoanCard({ s, withStatement, menu }: { s: LoanStatus; withStatement?: boolean; menu?: ReactNode }) {
  const [sheet, setSheet] = useState(false);
  const { fixedCost: f, loan } = s;
  const rhythm = f.rhythm === 'yearly' ? 'im Jahr' : 'im Monat';
  const when = [
    `${formatEuroShort(f.amount)} ${rhythm}`,
    `seit ${monthLong(loan.start)}`,
    s.open === 0 ? 'abbezahlt' : s.end ? `bis ${monthLong(s.end)}${s.endReckoned ? ' (gerechnet ohne Zinsen)' : ''}` : null,
    loan.interest !== undefined ? `${loan.interest.toLocaleString('de-DE')} % Zinsen` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="loan">
      <div className="kv">
        <span className="plan-name">{f.name}</span>
        <span className="loan-end">
          <span className="num">{formatEuro(s.open)} offen</span>
          {menu}
        </span>
      </div>
      <LoanBar repaid={s.repaid} open={s.open} />
      <div className="loan-legend">
        <span>
          <i className="swatch repaid" aria-hidden="true" /> Abbezahlt {formatEuro(s.repaid)}
        </span>
        <span>
          <i className="swatch open" aria-hidden="true" /> Offen {formatEuro(s.open)}
        </span>
      </div>
      <p className="list-meta">{when}</p>
      {withStatement && s.open > 0 && (
        <button type="button" className="link-like" onClick={() => setSheet(true)}>
          Offen laut Kontoauszug eintragen
        </button>
      )}
      {sheet && <StatementSheet s={s} onClose={() => setSheet(false)} />}
    </div>
  );
}

function StatementSheet({ s, onClose }: { s: LoanStatus; onClose: () => void }) {
  const act = useAct();
  const [open, setOpen] = useState<Cents | null>(s.open);
  return (
    <Sheet title={s.fixedCost.name} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (open === null) return;
          if (await act((x) => setLoanOpen(x, s.fixedCost.id, open), 'Eingetragen')) onClose();
        }}
      >
        <AmountField label="Noch offen laut Kontoauszug" cents={open} onCents={setOpen} hint={`Laut App ${formatEuro(s.open)}`} />
        <p className="field-hint">Mit Zinsen ist nicht jede Rate ganz Tilgung. Was die Bank als Restschuld nennt, gilt; die bestätigten Raten bleiben, wie sie sind.</p>
        <button type="submit" className="btn primary wide" style={{ marginTop: 12 }} disabled={open === null}>
          Restschuld übernehmen
        </button>
      </form>
    </Sheet>
  );
}
