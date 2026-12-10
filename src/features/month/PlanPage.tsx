import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAct } from '../../app/useAct';
import { nowIso } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { VERSES } from '../../content/verses';
import { monthLong, monthName } from '../../domain/dates';
import { monthlyPots, openMonth, savingsBalance, savingsPots } from '../../domain/ledger';
import type { FixedItem } from '../../domain/model';
import { formatEuro, formatEuroShort, sum, type Cents } from '../../domain/money';
import { draftPlan, neededRate, nextToPlan, planAverages, releaseMonth, summarizePlan, type PlanInput } from '../../domain/monthFlow';
import { AmountField, Verse } from '../../ui/bits';
import { PageHead } from '../../ui/PageHeader';
import { Step } from './MonthPage';

const KEY = 'hh:plan';

interface Draft {
  plan: PlanInput;
  /** Fixed costs not to plan this month (by id). */
  skipped: string[];
}

function loadDraft(month: string): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft;
    return d.plan?.month === month ? d : null;
  } catch {
    return null;
  }
}

/** What goes to the release: the fixed costs not skipped. */
function toInput(d: Draft): PlanInput {
  return { ...d.plan, fixed: d.plan.fixed.filter((f) => !d.skipped.includes(f.fixedCostId)) };
}

export function PlanPage() {
  const h = useHousehold();
  const next = nextToPlan(h);
  const open = openMonth(h);
  if (!next) {
    return (
      <>
        <PageHead title="Planen" back={{ to: '/monat', label: 'Monat' }} />
        <p className="hint">
          {open ? `Der ${monthName(open.id)} ist geplant und läuft. Geplant wird wieder, wenn er abgeschlossen ist.` : 'Gerade ist kein Monat zu planen.'}
        </p>
        {open && (
          <Link to="/monat" className="btn wide">
            Zum Abschluss des {monthName(open.id)}
          </Link>
        )}
      </>
    );
  }
  return <Planner key={next.month} />;
}

function Planner() {
  const h = useHousehold();
  const act = useAct();
  const navigate = useNavigate();
  const next = nextToPlan(h)!;
  const [draft, setDraft] = useState<Draft>(() => loadDraft(next.month) ?? { plan: draftPlan(h)!, skipped: [] });
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(draft));
  }, [draft]);

  const plan = draft.plan;
  const input = toInput(draft);
  const s = summarizePlan(next.available, input);
  const avg = planAverages(h, next.month);
  const pots = monthlyPots(h);
  const savings = savingsPots(h);
  const name = monthName(next.month);
  const setPlan = (p: Partial<PlanInput>) => setDraft((d) => ({ ...d, plan: { ...d.plan, ...p } }));
  const setFixed = (id: string, amount: Cents) =>
    setPlan({ fixed: plan.fixed.map((f): FixedItem => (f.fixedCostId === id ? { ...f, amount } : f)) });
  const toggleFixed = (id: string) =>
    setDraft((d) => ({ ...d, skipped: d.skipped.includes(id) ? d.skipped.filter((x) => x !== id) : [...d.skipped, id] }));
  const reserve = savings.find((p) => p.kind === 'reserve');

  const release = async () => {
    if (s.free !== 0) return;
    const ok = await act((x) => releaseMonth(x, input, nowIso()), `${name} freigegeben`);
    if (ok) {
      localStorage.removeItem(KEY);
      void navigate('/', { replace: true });
    }
  };

  return (
    <>
      <PageHead title={`${name} planen`} line={monthLong(next.month)} back={{ to: '/', label: 'Heute' }} />

      <section className="card head-sums" aria-label="Zum Verteilen">
        <div>
          <div className="label-caps">Zum Verteilen</div>
          <div className="big-sum">{formatEuro(next.available)}</div>
        </div>
        <div className="right">
          Noch frei
          <b className="num">{formatEuro(s.free)}</b>
        </div>
      </section>

      <Step no={1} title="Zuerst geben" end={<span className="num">{formatEuro(s.giving)}</span>}>
        <Verse verse={VERSES.giver} />
        <AmountField label={`Spenden im ${name}`} emptyIsZero cents={plan.giving} onCents={(c) => setPlan({ giving: c ?? 0 })} />
        <p className="field-hint">Wird am 1. {name} als gegeben eingetragen.</p>
      </Step>

      <Step no={2} title="Feste Kosten" end={<span className="num">{formatEuro(s.fixed)}</span>}>
        {plan.fixed.length === 0 && <p className="hint">Keine feste Ausgabe in diesem Monat.</p>}
        {plan.fixed.map((f) => {
          const skipped = draft.skipped.includes(f.fixedCostId);
          const yearly = h.fixedCosts.find((x) => x.id === f.fixedCostId)?.rhythm === 'yearly';
          return (
            <div key={f.fixedCostId} className="plan-row">
              <label className="check-line">
                <input type="checkbox" checked={!skipped} onChange={() => toggleFixed(f.fixedCostId)} />
                <span>
                  <span className="plan-name">{f.name}</span>
                  <span className="list-meta">
                    am {f.day}.{yearly ? ' · einmal im Jahr' : ''}
                  </span>
                </span>
              </label>
              {!skipped && (
                <AmountField label={`${f.name}: Betrag`} hideLabel narrow emptyIsZero cents={f.amount} onCents={(c) => setFixed(f.fixedCostId, c ?? 0)} />
              )}
            </div>
          );
        })}
        <p className="field-hint">Erst wenn eine Lastschrift abgebucht ist, bestätigst du sie unter „Feste Kosten“.</p>
      </Step>

      <Step
        no={3}
        title="Töpfe"
        end={
          avg.months.length > 0 && (
            <button
              type="button"
              className="btn small"
              onClick={() =>
                setPlan({ plans: Object.fromEntries(pots.map((p) => [p.id, Math.max(0, Math.round((avg.byPot[p.id] ?? 0) / 100) * 100)])) })
              }
            >
              Durchschnitt übernehmen
            </button>
          )
        }
      >
        {pots.map((p) => {
          const carried = next.carry[p.id] ?? 0;
          const planned = plan.plans[p.id] ?? 0;
          const meta = [
            avg.months.length > 0 ? `Durchschnitt ${formatEuroShort(avg.byPot[p.id] ?? 0)}` : 'Noch kein Durchschnitt',
            carried > 0 ? `mitgenommen ${formatEuro(carried)}` : null,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <div key={p.id} className="plan-row">
              <span>
                <span className="plan-name">{p.name}</span>
                <span className="list-meta">{meta}</span>
                {carried > 0 && <span className="list-meta">Im Topf dann {formatEuro(planned + carried)}</span>}
              </span>
              <AmountField label={`${p.name}: Plan`} hideLabel narrow emptyIsZero cents={planned} onCents={(c) => setPlan({ plans: { ...plan.plans, [p.id]: c ?? 0 } })} />
            </div>
          );
        })}
        <p className="footnote">
          {avg.months.length > 0
            ? `Durchschnitt aus ${avg.months.length === 1 ? 'dem abgeschlossenen Monat' : `den letzten ${avg.months.length} abgeschlossenen Monaten`} (${avg.months.map((m) => monthName(m)).join(', ')}).`
            : 'Der Durchschnitt erscheint, sobald ein Monat abgeschlossen ist.'}
        </p>
      </Step>

      <Step no={4} title="Zurücklegen" end={<span className="num">{formatEuro(s.rates)}</span>}>
        {savings.length === 0 && <p className="hint">Noch kein Sparziel und keine Rücklage.</p>}
        {savings.map((p) => {
          const balance = savingsBalance(h, p.id);
          const needed = neededRate(h, p, next.month);
          let meta = `Zurückgelegt ${formatEuro(balance)}`;
          if (p.kind === 'goal' && p.target !== undefined) {
            meta = `${formatEuroShort(balance)} von ${formatEuroShort(p.target)}`;
            if (p.targetMonth && needed !== undefined)
              meta += needed > 0 ? ` · bis ${monthLong(p.targetMonth)} nötig ${formatEuroShort(needed)} im Monat` : ' · erreicht';
          }
          return (
            <div key={p.id} className="plan-row">
              <span>
                <span className="plan-name">{p.name}</span>
                <span className="list-meta">{meta}</span>
              </span>
              <AmountField label={`${p.name}: zurücklegen`} hideLabel narrow emptyIsZero cents={plan.rates[p.id] ?? 0} onCents={(c) => setPlan({ rates: { ...plan.rates, [p.id]: c ?? 0 } })} />
            </div>
          );
        })}
        {reserve && s.free > 0 && (
          <button
            type="button"
            className="btn small"
            style={{ marginTop: 10 }}
            onClick={() => setPlan({ rates: { ...plan.rates, [reserve.id]: (plan.rates[reserve.id] ?? 0) + s.free } })}
          >
            {formatEuro(s.free)} zur {reserve.name} legen
          </button>
        )}
      </Step>

      <section className="card" aria-label="Zusammen">
        <div className="kv">
          <span>Gegeben</span>
          <span className="num">{formatEuro(s.giving)}</span>
        </div>
        <div className="kv">
          <span>Feste Kosten</span>
          <span className="num">{formatEuro(s.fixed)}</span>
        </div>
        <div className="kv">
          <span>Töpfe</span>
          <span className="num">{formatEuro(s.pots)}</span>
        </div>
        <div className="kv">
          <span>Zurückgelegt</span>
          <span className="num">{formatEuro(s.rates)}</span>
        </div>
        <div className="kv total">
          <span>Noch frei</span>
          <span className="num">{formatEuro(s.free)}</span>
        </div>
      </section>

      {s.free !== 0 && (
        <p className="hint">
          {s.free > 0
            ? `Noch ${formatEuro(s.free)} frei. Leg sie in einen Topf oder zurück.`
            : `${formatEuro(-s.free)} mehr verteilt, als da ist. Nimm bei einem Topf oder beim Zurücklegen etwas weg.`}
        </p>
      )}
      <button type="button" className="btn primary wide" disabled={s.free !== 0} onClick={() => void release()}>
        {name} freigeben
      </button>
      {sum(Object.values(next.carry)) > 0 && (
        <p className="footnote">Mitgenommen werden {formatEuro(sum(Object.values(next.carry)))}; sie bleiben in ihren Töpfen und zählen nicht zum Verteilen.</p>
      )}
    </>
  );
}
