import { ask } from '../../app/ask';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useAct } from '../../app/useAct';
import { nowIso, useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { RuleError, setExpectedDropped } from '../../domain/actions';
import { addMonths, formatDayMonth, lastDay, monthLong, monthName, type IsoDate } from '../../domain/dates';
import { bufferPot, expectedStatus, lastClosedMonth, openMonth, savingsPots } from '../../domain/ledger';
import { formatEuro, sum, type Cents } from '../../domain/money';
import { closeFrom, closeMonth, nextToPlan, previewClose, type ClosePreview, type LeftoverChoice } from '../../domain/monthFlow';
import { AmountField, Note, Seg } from '../../ui/bits';
import { PageHead } from '../../ui/PageHeader';
import { rowDifference, tillRows, toBalances, typedFromApp, type Typed } from './tills';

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
  const rows = tillRows(h);
  const [typed, setTyped] = useState<Typed>(() => typedFromApp(rows));
  const actual = toBalances(rows, typed);
  const [leftovers, setLeftovers] = useState<Record<string, LeftoverChoice>>({});
  const targets = savingsPots(h);
  const firstTarget = targets.find((p) => p.kind === 'goal') ?? targets[0];

  const date: IsoDate = month ? (today < lastDay(month.id) ? today : lastDay(month.id)) : today;
  const preview = useMemo<ClosePreview | null>(() => {
    const given = toBalances(tillRows(h), typed);
    if (!month || !given) return null;
    try {
      return previewClose(h, { actual: given, leftovers, date });
    } catch (e) {
      if (e instanceof RuleError) return null;
      throw e;
    }
  }, [h, month, typed, leftovers, date]);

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
  const expected = expectedStatus(h, month);
  const running = today < lastDay(month.id);
  const opens = closeFrom(month.id);
  const blockers = preview ? [...new Set(preview.tooEarly ? preview.blockers.slice(1) : preview.blockers)] : [];
  const buffer = bufferPot(h);
  const covered = preview ? sum(Object.values(preview.covered)) : 0;

  const close = async () => {
    if (!preview || !actual || preview.blockers.length > 0) return;
    if (!(await ask(`${monthName(month.id)} abschließen? Danach lässt er sich nicht mehr ändern.`, `${monthName(month.id)} abschließen`))) return;
    const ok = await act(
      (x) => closeMonth(x, { actual, leftovers, date }, nowIso()),
      `${monthName(month.id)} abgeschlossen`,
    );
    if (ok) void navigate('/monat/planen');
  };

  return (
    <>
      <PageHead title={`${monthName(month.id)} abschließen`} line={monthLong(month.id)} />
      {running && (
        <p className="hint">
          Der {monthName(month.id)} läuft bis zum {formatDayMonth(lastDay(month.id))}.{' '}
          {today < opens ? `Abschließen kannst du ab dem ${formatDayMonth(opens)}, ` : 'Schließ ihn ab, '}
          wenn die letzten Einträge drin sind und {rows.length > 2 ? 'die Kontoauszüge da sind' : 'der Kontoauszug da ist'}.
        </p>
      )}

      <Step no={1} title="Abgleichen">
        <p className="hint">
          Schau auf {rows.length > 2 ? 'die Kontoauszüge' : 'den Kontoauszug'} und zähl das Bargeld. Stimmt etwas nicht, wird der Unterschied
          ausgeglichen.
        </p>
        {rows.map((row) => {
          const diff = rowDifference(preview?.difference, row.key);
          return (
            <div key={row.key} className="reconcile">
              <div className="kv">
                <span>{row.label} laut App</span>
                <span className="num">{formatEuro(row.app)}</span>
              </div>
              <AmountField
                label={`${row.label} tatsächlich`}
                cents={typed[row.key] ?? null}
                onCents={(c) => setTyped((t) => ({ ...t, [row.key]: c }))}
                allowNegative={row.allowNegative}
                hint={
                  diff !== 0
                    ? `${differenceText(diff)}. Wird als Ausgleich ${diff < 0 ? 'unter' : 'zu'} ${buffer?.name ?? 'Unvorhergesehenes'} gebucht.`
                    : typed[row.key] !== null
                      ? 'Stimmt überein.'
                      : undefined
                }
              />
            </div>
          );
        })}
      </Step>

      <Step no={2} title="Was übrig ist">
        {!preview && <p className="hint">Erst wenn alle Beträge eingetragen sind, steht hier, was übrig ist.</p>}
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

      {expected.length > 0 && (
        <section className="card" aria-label="Erwartete Einnahmen">
          <div className="label-caps">Erwartete Einnahmen</div>
          {expected.map((x) => (
            <div key={x.item.id} className="plan-row">
              <span>
                <span className="plan-name">{x.item.note}</span>
                <span className="list-meta">
                  {x.state === 'received'
                    ? `eingegangen · ${formatEuro(x.received)}`
                    : x.state === 'dropped'
                      ? `gestrichen · ${formatEuro(x.item.amount)} fehlen in „Noch nicht verteilt“`
                      : `erwartet · ${formatEuro(x.item.amount)}`}
                </span>
              </span>
              {x.state === 'open' && (
                <span className="button-col">
                  <Link to="/eintragen" state={{ expectedId: x.item.id }} className="btn small">
                    Eingegangen eintragen
                  </Link>
                  <button
                    type="button"
                    className="btn small"
                    onClick={async () => {
                      if (await ask(`${x.item.note} kommt diesen Monat nicht? Dann fehlen ${formatEuro(x.item.amount)}; der Abschluss gleicht es aus dem neuen Monat aus.`, 'Streichen'))
                        void act((h2) => setExpectedDropped(h2, x.item.id, true), 'Gestrichen');
                    }}
                  >
                    Kommt nicht
                  </button>
                </span>
              )}
              {x.state === 'dropped' && (
                <button type="button" className="btn small" onClick={() => void act((h2) => setExpectedDropped(h2, x.item.id, false), 'Wieder erwartet')}>
                  Doch erwarten
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {blockers.length > 0 && (
        <Note>
          {blockers.map((b) => (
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
