import { ask } from '../../app/ask';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useAct } from '../../app/useAct';
import { nowIso, useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { RuleError } from '../../domain/actions';
import { addMonths, formatDayMonth, lastDay, monthLong, monthName, type IsoDate } from '../../domain/dates';
import { balances, bufferPot, lastClosedMonth, openMonth, savingsPots } from '../../domain/ledger';
import { formatEuro, sum, type Cents } from '../../domain/money';
import { closeMonth, nextToPlan, previewClose, type ClosePreview, type LeftoverChoice } from '../../domain/monthFlow';
import { AmountField, Note, Seg } from '../../ui/bits';
import { PageHead } from '../../ui/PageHeader';

export function Step({ no, title, children, end }: { no: number; title: string; children: ReactNode; end?: ReactNode }) {
  return (
    <section className="step" aria-label={`Schritt ${no}: ${title}`}>
      <div className="step-head">
        <h2 className="step-title">
          <span className="step-no">{no}</span> {title}
        </h2>
        {end}
      </div>
      {children}
    </section>
  );
}

/** "um 5,50 € weniger" / "um 5,50 € mehr". */
function differenceText(diff: Cents): string {
  return diff < 0 ? `${formatEuro(-diff)} weniger als in der App` : `${formatEuro(diff)} mehr als in der App`;
}

export function MonthPage() {
  const h = useHousehold();
  const today = useToday();
  const act = useAct();
  const navigate = useNavigate();
  const month = openMonth(h);
  const app = balances(h);
  const [actual, setActual] = useState<{ account: Cents | null; cash: Cents | null }>({ account: app.account, cash: app.cash });
  const [leftovers, setLeftovers] = useState<Record<string, LeftoverChoice>>({});
  const targets = savingsPots(h);
  const firstTarget = targets.find((p) => p.kind === 'goal') ?? targets[0];

  const date: IsoDate = month ? (today < lastDay(month.id) ? today : lastDay(month.id)) : today;
  const ready = actual.account !== null && actual.cash !== null;
  const preview = useMemo<ClosePreview | null>(() => {
    if (!month || !ready) return null;
    try {
      return previewClose(h, { actual: { account: actual.account!, cash: actual.cash! }, leftovers, date });
    } catch (e) {
      if (e instanceof RuleError) return null;
      throw e;
    }
  }, [h, month, ready, actual, leftovers, date]);

  if (!month) {
    if (nextToPlan(h)) return <Navigate to="/monat/planen" replace />;
    const last = lastClosedMonth(h);
    return (
      <>
        <PageHead title="Monat" />
        <p className="hint">{last ? `${monthLong(last.id)} ist abgeschlossen.` : 'Noch kein Monat angelegt.'}</p>
      </>
    );
  }

  const next = addMonths(month.id, 1);
  const running = today < lastDay(month.id);
  const buffer = bufferPot(h);
  const covered = preview ? sum(Object.values(preview.covered)) : 0;

  const close = async () => {
    if (!preview || preview.blockers.length > 0) return;
    if (!ask(`${monthName(month.id)} abschließen? Danach lässt er sich nicht mehr ändern.`)) return;
    const ok = await act(
      (x) => closeMonth(x, { actual: { account: actual.account!, cash: actual.cash! }, leftovers, date }, nowIso()),
      `${monthName(month.id)} abgeschlossen`,
    );
    if (ok) void navigate('/monat/planen');
  };

  return (
    <>
      <PageHead title={`${monthName(month.id)} abschließen`} line={monthLong(month.id)} />
      {running && (
        <p className="hint">
          Der {monthName(month.id)} läuft bis zum {formatDayMonth(lastDay(month.id))}. Schließ ihn ab, wenn die letzten Einträge drin sind und der
          Kontoauszug da ist.
        </p>
      )}

      <Step no={1} title="Abgleichen">
        <p className="hint">Schau auf den Kontoauszug und zähl den Geldbeutel. Stimmt etwas nicht, wird der Unterschied ausgeglichen.</p>
        {(['account', 'cash'] as const).map((till) => {
          const diff = preview?.difference[till] ?? 0;
          return (
            <div key={till} className="reconcile">
              <div className="kv">
                <span>{till === 'account' ? 'Konto' : 'Geldbeutel'} laut App</span>
                <span className="num">{formatEuro(app[till])}</span>
              </div>
              <AmountField
                label={`${till === 'account' ? 'Konto' : 'Geldbeutel'} tatsächlich`}
                cents={actual[till]}
                onCents={(c) => setActual((a) => ({ ...a, [till]: c }))}
                allowNegative={till === 'account'}
                hint={
                  diff !== 0
                    ? `${differenceText(diff)}. Wird als Ausgleich ${diff < 0 ? 'unter' : 'zu'} ${buffer?.name ?? 'Unvorhergesehenes'} gebucht.`
                    : actual[till] !== null
                      ? 'Stimmt überein.'
                      : undefined
                }
              />
            </div>
          );
        })}
      </Step>

      <Step no={2} title="Was übrig ist">
        {!preview && <p className="hint">Erst wenn beide Beträge stimmen, steht hier, was übrig ist.</p>}
        {preview && (
          <>
            {preview.rests.length === 0 && <p className="hint">Kein Topf in diesem Monat.</p>}
            {preview.rests.map(({ pot, rest }) => {
              const choice = leftovers[pot.id];
              if (rest < 0)
                return (
                  <div key={pot.id} className="leftover">
                    <div className="kv">
                      <span>{pot.name}</span>
                      <span className="num over">{formatEuro(-rest)} über dem Plan</span>
                    </div>
                    <p className="field-hint">Wird aus dem Geld für {monthName(next)} ausgeglichen.</p>
                  </div>
                );
              if (rest === 0)
                return (
                  <div key={pot.id} className="leftover kv">
                    <span>{pot.name}</span>
                    <span className="num over">{formatEuro(0)}</span>
                  </div>
                );
              return (
                <div key={pot.id} className="leftover">
                  <div className="kv">
                    <span>{pot.name}</span>
                    <span className="num">{formatEuro(rest)}</span>
                  </div>
                  <Seg
                    label={`${pot.name}: was mit dem Rest geschieht`}
                    value={choice?.action ?? 'carry'}
                    options={[
                      { value: 'carry', label: 'Mitnehmen' },
                      { value: 'save', label: 'Zurücklegen' },
                    ]}
                    onChange={(v) =>
                      setLeftovers((l) => {
                        const copy = { ...l };
                        if (v === 'carry' || !firstTarget) delete copy[pot.id];
                        else copy[pot.id] = { action: 'save', targetId: firstTarget.id };
                        return copy;
                      })
                    }
                    full
                    compact
                  />
                  {choice?.action === 'save' && (
                    <div className="field">
                      <label htmlFor={`target-${pot.id}`}>Zurücklegen für</label>
                      <select
                        id={`target-${pot.id}`}
                        className="input"
                        value={choice.targetId}
                        onChange={(e) => setLeftovers((l) => ({ ...l, [pot.id]: { action: 'save', targetId: e.target.value } }))}
                      >
                        {targets.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              );
            })}
            {targets.length === 0 && <p className="field-hint">Zurücklegen geht, sobald es ein Sparziel oder eine Rücklage gibt.</p>}

            <div className="sums-block">
              <div className="kv">
                <span>Mitgenommen in die Töpfe</span>
                <span className="num">{formatEuro(sum(Object.values(preview.carry)))}</span>
              </div>
              <div className="kv">
                <span>Zurückgelegt</span>
                <span className="num">{formatEuro(sum(preview.saved.map((s) => s.amount)))}</span>
              </div>
              {covered !== 0 && (
                <div className="kv">
                  <span>Ausgleich für Töpfe über dem Plan</span>
                  <span className="num">{formatEuro(covered)}</span>
                </div>
              )}
              <div className="kv total">
                <span>Für {monthName(next)} zu verteilen</span>
                <span className="num">{formatEuro(preview.nextAvailable)}</span>
              </div>
            </div>
            <p className="footnote">
              Zu verteilen ist, was im {monthName(month.id)} eingegangen und nicht verplant ist. Das Mitgenommene bleibt in seinem Topf.
            </p>
          </>
        )}
      </Step>

      {preview && preview.blockers.length > 0 && (
        <Note>
          {[...new Set(preview.blockers)].map((b) => (
            <p key={b} style={{ margin: 0 }}>
              {b}
            </p>
          ))}
          <p style={{ margin: '6px 0 0' }}>
            <Link to="/mehr/feste-kosten">Zu den festen Kosten</Link> · <Link to="/">Zu Heute</Link>
          </p>
        </Note>
      )}

      <button type="button" className="btn primary wide" disabled={!preview || preview.blockers.length > 0} onClick={() => void close()}>
        Abschließen und {monthName(next)} planen
      </button>
      <p className="footnote">Ein abgeschlossener Monat bleibt, wie er ist. Was danach noch auffällt, kommt als Ausgleich in den neuen Monat.</p>
    </>
  );
}
