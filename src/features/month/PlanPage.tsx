/**
 * The planning assistant (0.6.0): step by step through the new month, as the
 * concept has it: first the word and prayer, then looking back and giving
 * thanks, then the plan in the order give, house, pots, provide, and at the
 * end God's promise. The rules of the plan are those of monthFlow; the
 * assistant only orders them. The short form ("Wie im Dezember planen") keeps
 * word and prayer and goes straight to the overview; it is a full plan.
 */
import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAct } from '../../app/useAct';
import { nowIso } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { FOURTH_PETITION, PLANNING_PRAYER } from '../../content/prayer';
import { VERSES } from '../../content/verses';
import { monthLong, monthName, monthParts } from '../../domain/dates';
import { lastClosedMonth, loanStatus, loans, monthlyPots, openMonth, savingsBalance, savingsPots } from '../../domain/ledger';
import type { FixedItem, Household } from '../../domain/model';
import { formatEuro, formatEuroShort, sum, type Cents } from '../../domain/money';
import {
  draftPlan,
  neededRate,
  nextToPlan,
  planAverages,
  releaseMonth,
  releasedPlan,
  summarizePlan,
  type PlanInput,
  type PlanSummary,
  type Recipient,
} from '../../domain/monthFlow';
import { givingShare, lookBack, planChanges, reserveOrientation } from '../../domain/planning';
import { AmountField, Verse } from '../../ui/bits';
import { Icon } from '../../ui/Icons';
import { PageHead } from '../../ui/PageHeader';
import { LoanCard } from '../fixed/LoanCard';

const KEY = 'hh:plan';

const STEPS = [
  { title: 'Innehalten', line: 'Bevor du planst' },
  { title: 'Zurückschauen und danken', line: 'Was geschehen ist' },
  { title: 'Was anvertraut ist', line: 'Zum Verteilen' },
  { title: 'Zuerst geben', line: 'Von den Erstlingen' },
  { title: 'Für das Haus sorgen', line: 'Feste Kosten' },
  { title: 'Das tägliche Brot', line: 'Die Töpfe' },
  { title: 'Vorsorgen', line: 'Zurücklegen' },
  { title: 'Überschlagen und freigeben', line: 'Der Monat im Ganzen' },
] as const;
const LAST = STEPS.length - 1;

interface Draft {
  plan: PlanInput;
  /** Fixed costs not to plan this month (by id). */
  skipped: string[];
  /** The step shown, 0 to 7; kept, so that planning can be interrupted. */
  step: number;
  /** The short form: from the first step straight to the overview. */
  short?: boolean;
}

function loadDraft(month: string): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft;
    return d.plan?.month === month ? { ...d, step: Math.min(Math.max(d.step ?? 0, 0), LAST) } : null;
  } catch {
    return null;
  }
}

/** What goes to the release: the fixed costs not skipped, the recipients that have a name or an amount. */
function toInput(d: Draft): PlanInput {
  const givingTo = d.plan.givingTo?.filter((r) => r.amount > 0 || r.name.trim());
  const expected = d.plan.expected?.filter((e) => e.amount > 0 || e.note.trim());
  return {
    ...d.plan,
    givingTo: givingTo?.length ? givingTo : undefined,
    expected: expected?.length ? expected : undefined,
    fixed: d.plan.fixed.filter((f) => !d.skipped.includes(f.fixedCostId)),
  };
}

export function PlanPage() {
  const h = useHousehold();
  const next = nextToPlan(h);
  const open = openMonth(h);
  // After the release the month is no longer "next": the promise stays until "Zu Heute".
  const [released, setReleased] = useState<string | null>(null);
  if (released) return <Assurance month={released} />;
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
  return <Assistant key={next.month} onReleased={setReleased} />;
}

/** After the release: no success screen, but God's promise. */
function Assurance({ month }: { month: string }) {
  const navigate = useNavigate();
  return (
    <>
      <PageHead title={`${monthName(month)} freigegeben`} line={monthLong(month)} />
      <section className="assist-promise">
        <Verse verse={VERSES.supply} />
      </section>
      <button type="button" className="btn primary wide" onClick={() => void navigate('/', { replace: true })}>
        Zu Heute
      </button>
    </>
  );
}

interface StepProps {
  h: Household;
  draft: Draft;
  setDraft: Dispatch<SetStateAction<Draft>>;
  setPlan: (p: Partial<PlanInput>) => void;
  s: PlanSummary;
  next: NonNullable<ReturnType<typeof nextToPlan>>;
  name: string;
  lastName: string;
}

function Assistant({ onReleased }: { onReleased: (month: string) => void }) {
  const h = useHousehold();
  const act = useAct();
  const next = nextToPlan(h)!;
  const last = lastClosedMonth(h)!;
  const [draft, setDraft] = useState<Draft>(() => loadDraft(next.month) ?? { plan: draftPlan(h)!, skipped: [], step: 0 });
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(draft));
    } catch {
      // Without storage the draft lives only while the page is open.
    }
  }, [draft]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [draft.step]);

  const input = toInput(draft);
  const s = summarizePlan(next.available, input);
  const name = monthName(next.month);
  const lastName = monthName(last.id);
  const setPlan = (p: Partial<PlanInput>) => setDraft((d) => ({ ...d, plan: { ...d.plan, ...p } }));
  const go = (step: number, short = draft.short) => setDraft((d) => ({ ...d, step, short: step === 0 ? false : short }));
  const step = draft.step;

  const release = async () => {
    if (s.free !== 0) return;
    const ok = await act((x) => releaseMonth(x, input, nowIso()));
    if (ok) {
      localStorage.removeItem(KEY);
      onReleased(next.month);
    }
  };

  const nav = (
    <div className="button-row assist-nav">
      <button type="button" className="btn" onClick={() => go(draft.short && step === LAST ? 0 : step - 1)}>
        Zurück
      </button>
      {step < LAST && (
        <button type="button" className="btn primary" onClick={() => go(step + 1)}>
          Weiter
        </button>
      )}
    </div>
  );

  const props: StepProps = { h, draft, setDraft, setPlan, s, next, name, lastName };

  return (
    <>
      <PageHead title={`${name} planen`} line={monthLong(next.month)} back={{ to: '/', label: 'Heute' }} />
      <div
        className="assist-progress"
        role="progressbar"
        aria-label="Fortschritt der Planung"
        aria-valuemin={1}
        aria-valuemax={STEPS.length}
        aria-valuenow={step + 1}
      >
        <span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>
      <header className="assist-head">
        <h2>{STEPS[step]!.title}</h2>
        <span className="assist-line">{draft.short && step === LAST ? `Wie im ${lastName}` : STEPS[step]!.line}</span>
        {step >= 3 && (
          <span className="assist-free">
            Noch frei <b className="num">{formatEuro(s.free)}</b>
          </span>
        )}
      </header>

      {step === 0 && (
        <>
          <Stillness />
          <button type="button" className="btn primary wide" onClick={() => go(1, false)}>
            Mit der Planung beginnen
          </button>
          <button type="button" className="btn wide" style={{ marginTop: 10 }} onClick={() => go(LAST, true)}>
            Wie im {lastName} planen
          </button>
          <p className="footnote">Die Kurzform übernimmt die Werte vom {lastName} und zeigt nur, was diesmal anders ist. Wer so plant, hat geplant.</p>
        </>
      )}
      {step === 1 && <LookBackStep {...props} />}
      {step === 2 && <EntrustedStep {...props} />}
      {step === 3 && <GiveStep {...props} />}
      {step === 4 && <HouseStep {...props} />}
      {step === 5 && <PotsStep {...props} />}
      {step === 6 && <ProvideStep {...props} />}
      {step === LAST && (
        <>
          <OverviewStep {...props} go={go} />
          <button type="button" className="btn primary wide" disabled={s.free !== 0} onClick={() => void release()}>
            {name} freigeben
          </button>
        </>
      )}
      {step > 0 && nav}
    </>
  );
}

/** Word and explanation beside the work: on a wide screen side by side. */
function Columns({ word, children }: { word: ReactNode; children: ReactNode }) {
  return (
    <div className="assist-body">
      <div className="assist-word">{word}</div>
      <div className="assist-work">{children}</div>
    </div>
  );
}

function Stillness() {
  return (
    <div className="assist-still">
      <Verse verse={VERSES.earth} />
      <section className="card assist-prayer" aria-label={FOURTH_PETITION.title}>
        <div className="label-caps">{FOURTH_PETITION.title}</div>
        <p className="assist-petition">{FOURTH_PETITION.words}</p>
        {FOURTH_PETITION.qa.map(([q, a]) => (
          <p key={q}>
            <i>{q}</i> {a}
          </p>
        ))}
        <p className="footnote">Aus Luthers Kleinem Katechismus.</p>
      </section>
      {PLANNING_PRAYER && (
        <section className="card assist-prayer" aria-label={PLANNING_PRAYER.title}>
          <div className="label-caps">{PLANNING_PRAYER.title}</div>
          {PLANNING_PRAYER.parts.map((part) => (
            <p key={part} className="assist-lines">
              {part}
            </p>
          ))}
          <p className="footnote">{PLANNING_PRAYER.source}</p>
        </section>
      )}
    </div>
  );
}

function Kv({ label, cents, total }: { label: ReactNode; cents: Cents; total?: boolean }) {
  return (
    <div className={`kv${total ? ' total' : ''}`}>
      <span>{label}</span>
      <span className="num">{formatEuro(cents)}</span>
    </div>
  );
}

function LookBackStep({ h, draft, setPlan, lastName }: StepProps) {
  const b = lookBack(h, lastClosedMonth(h)!);
  return (
    <Columns word={<Verse verse={VERSES.bless} />}>
      <section className="card" aria-label={`Der ${lastName}`}>
        <div className="label-caps">Der {lastName}</div>
        <Kv label="Eingegangen" cents={b.income} />
        <Kv label="Gegeben" cents={b.given} />
        <Kv label="Zurückgelegt" cents={b.saved} />
        {b.pots.map(({ pot, spent, budget }) => (
          <div key={pot.id} className="kv">
            <span>{pot.name}</span>
            <span className="num">
              {formatEuroShort(spent)} von {formatEuroShort(budget)}
            </span>
          </div>
        ))}
      </section>
      <div className="field">
        <label htmlFor="thanks">Wofür ich danke (freiwillig)</label>
        <textarea id="thanks" className="input" rows={3} value={draft.plan.thanks ?? ''} onChange={(e) => setPlan({ thanks: e.target.value })} />
        <p className="field-hint">Bleibt nur auf diesem Gerät, beim {lastName}.</p>
      </div>
    </Columns>
  );
}

function EntrustedStep({ draft, setPlan, s, next, lastName, name }: StepProps) {
  const carried = sum(Object.values(next.carry));
  const expected = draft.plan.expected ?? [];
  const setExpected = (list: { note: string; amount: Cents }[]) => setPlan({ expected: list.length ? list : undefined });
  return (
    <Columns word={<Verse verse={VERSES.strength} />}>
      <section className="card" aria-label="Zum Verteilen">
        <div className="label-caps">Zum Verteilen im {name}</div>
        <div className="big-sum">{formatEuro(s.available)}</div>
        <Kv label={`Aus dem ${lastName}`} cents={next.available} />
        {expected.map((e, i) => (
          <div key={i} className="plan-row recipient-row">
            <input
              className="input"
              aria-label={`Erwartete Einnahme ${i + 1}: Name`}
              value={e.note}
              placeholder="Gehalt, Kindergeld …"
              onChange={(ev) => setExpected(expected.map((x, j) => (j === i ? { ...x, note: ev.target.value } : x)))}
            />
            <AmountField
              label={`Erwartete Einnahme ${i + 1}: Betrag`}
              hideLabel
              narrow
              emptyIsZero
              cents={e.amount}
              onCents={(c) => setExpected(expected.map((x, j) => (j === i ? { ...x, amount: c ?? 0 } : x)))}
            />
            <button
              type="button"
              className="icon-btn"
              aria-label={`Erwartete Einnahme ${i + 1} entfernen`}
              onClick={() => setExpected(expected.filter((_, j) => j !== i))}
            >
              <Icon name="trash" plain />
            </button>
          </div>
        ))}
      </section>
      <button type="button" className="btn small" style={{ marginTop: 10 }} onClick={() => setExpected([...expected, { note: '', amount: 0 }])}>
        <Icon name="plus" plain /> Erwartete Einnahme ergänzen
      </button>
      <p className="field-hint">
        „Aus dem {lastName}“ ist, was dort eingegangen und noch nicht verplant ist. Eine erwartete Einnahme, etwa das Gehalt am Monatsende, wird mitverteilt. Wenn sie eingeht, trägst du sie als Einnahme ein und wählst sie aus.
      </p>
      {carried > 0 && <p className="hint">Dazu bleiben {formatEuro(carried)} in den Töpfen, die mitgenommen werden. Sie zählen nicht zum Verteilen.</p>}
    </Columns>
  );
}

function GiveStep({ h, draft, setPlan, name, lastName }: StepProps) {
  const plan = draft.plan;
  const income = lookBack(h, lastClosedMonth(h)!).income;
  const recipients = plan.givingTo ?? [];
  const share = givingShare(plan.giving, income);
  const setRecipients = (list: Recipient[]) =>
    setPlan({ givingTo: list.length ? list : undefined, giving: list.length ? sum(list.map((r) => r.amount)) : plan.giving });
  return (
    <Columns
      word={
        <>
          <Verse verse={VERSES.firstfruits} />
          <Verse verse={VERSES.giver} />
        </>
      }
    >
      {recipients.length === 0 ? (
        <AmountField label={`Spenden im ${name}`} emptyIsZero cents={plan.giving} onCents={(c) => setPlan({ giving: c ?? 0 })} />
      ) : (
        <section className="card" aria-label="Empfänger">
          {recipients.map((r, i) => (
            <div key={i} className="plan-row recipient-row">
              <input
                className="input"
                aria-label={`Empfänger ${i + 1}: Name`}
                value={r.name}
                placeholder="Gemeinde, Mission …"
                onChange={(e) => setRecipients(recipients.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
              />
              <AmountField
                label={`Empfänger ${i + 1}: Betrag`}
                hideLabel
                narrow
                emptyIsZero
                cents={r.amount}
                onCents={(c) => setRecipients(recipients.map((x, j) => (j === i ? { ...x, amount: c ?? 0 } : x)))}
              />
              <button
                type="button"
                className="icon-btn"
                aria-label={`Empfänger ${i + 1} entfernen`}
                onClick={() => setRecipients(recipients.filter((_, j) => j !== i))}
              >
                <Icon name="trash" plain />
              </button>
            </div>
          ))}
          <Kv label={`Gegeben im ${name}`} cents={plan.giving} total />
        </section>
      )}
      <button
        type="button"
        className="btn small"
        style={{ marginTop: 10 }}
        onClick={() =>
          setRecipients([...(recipients.length ? recipients : plan.giving > 0 ? [{ name: '', amount: plan.giving }] : []), { name: '', amount: 0 }])
        }
      >
        <Icon name="plus" plain /> {recipients.length ? 'Weiteren Empfänger hinzufügen' : 'Auf Empfänger verteilen'}
      </button>
      {share && <p className="field-hint">{share} von dem, was im {lastName} eingegangen ist.</p>}
      <p className="field-hint">
        Wird am 1. {name} als gegeben eingetragen{recipients.length ? ', für jeden Empfänger eigens; so steht er auch in der Spendenliste' : ''}.
      </p>
    </Columns>
  );
}

function HouseStep({ h, draft, setPlan, setDraft, s, next, name }: StepProps) {
  const plan = draft.plan;
  const setFixed = (id: string, amount: Cents) => setPlan({ fixed: plan.fixed.map((f): FixedItem => (f.fixedCostId === id ? { ...f, amount } : f)) });
  const toggle = (id: string) => setDraft((d) => ({ ...d, skipped: d.skipped.includes(id) ? d.skipped.filter((x) => x !== id) : [...d.skipped, id] }));
  // Once a year, in January: a look at every contract and subscription.
  const january = monthParts(next.month)[1] === 1;
  return (
    <Columns
      word={
        <>
          <Verse verse={VERSES.house} />
          {january && (
            <>
              <Verse verse={VERSES.content} />
              <p className="hint">
                Einmal im Jahr: Geh die Verträge und Abos durch. Brauchen wir das noch? Was nicht mehr gebraucht wird, nimmst du unter Mehr → Feste Kosten
                heraus.
              </p>
            </>
          )}
        </>
      }
    >
      <section className="card" aria-label={`Feste Kosten im ${name}`}>
        {plan.fixed.length === 0 && <p className="hint">Keine feste Ausgabe in diesem Monat.</p>}
        {plan.fixed.map((f) => {
          const skipped = draft.skipped.includes(f.fixedCostId);
          const template = h.fixedCosts.find((x) => x.id === f.fixedCostId);
          const yearly = template?.rhythm === 'yearly';
          const loan = template && loanStatus(h, template);
          return (
            <div key={f.fixedCostId} className="plan-row">
              <label className="check-line">
                <input type="checkbox" checked={!skipped} onChange={() => toggle(f.fixedCostId)} />
                <span>
                  <span className={`plan-name${yearly ? ' strong' : ''}`}>{f.name}</span>
                  <span className="list-meta">
                    am {f.day}.{yearly ? ' · einmal im Jahr' : ''}
                    {loan ? ` · Rate, noch ${formatEuroShort(loan.open)} offen` : january && !yearly ? ' · Brauchen wir das noch?' : ''}
                  </span>
                </span>
              </label>
              {!skipped && (
                <AmountField label={`${f.name}: Betrag`} hideLabel narrow emptyIsZero cents={f.amount} onCents={(c) => setFixed(f.fixedCostId, c ?? 0)} />
              )}
            </div>
          );
        })}
        <Kv label="Feste Kosten" cents={s.fixed} total />
      </section>
      <p className="field-hint">
        Ohne Haken fällt die Ausgabe in diesem Monat nicht an. Erst wenn eine Lastschrift abgebucht ist, bestätigst du sie unter „Feste Kosten“.
      </p>
    </Columns>
  );
}

function PotsStep({ h, draft, setPlan, s, next, lastName }: StepProps) {
  const plan = draft.plan;
  const lastPlans = releasedPlan(h, lastClosedMonth(h)!).plans;
  const avg = planAverages(h, next.month);
  const pots = monthlyPots(h);
  return (
    <>
      <section className="card" aria-label="Töpfe">
        {pots.map((p) => {
          const carried = next.carry[p.id] ?? 0;
          const planned = plan.plans[p.id] ?? 0;
          const before = lastPlans[p.id];
          const meta = [
            before !== undefined ? `Plan ${lastName} ${formatEuroShort(before)}` : null,
            avg.months.length > 0 ? `Ø ${formatEuroShort(avg.byPot[p.id] ?? 0)}` : null,
            carried > 0 ? `mitgenommen ${formatEuroShort(carried)}` : null,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <div key={p.id} className="plan-row">
              <span>
                <span className="plan-name">{p.name}</span>
                {meta && <span className="list-meta">{meta}</span>}
                {carried > 0 && <span className="list-meta">Im Topf dann {formatEuro(planned + carried)}</span>}
              </span>
              <AmountField
                label={`${p.name}: Plan`}
                hideLabel
                narrow
                emptyIsZero
                cents={planned}
                onCents={(c) => setPlan({ plans: { ...plan.plans, [p.id]: c ?? 0 } })}
              />
            </div>
          );
        })}
        <Kv label="Töpfe" cents={s.pots} total />
      </section>
      <div className="button-row" style={{ marginTop: 10 }}>
        {avg.months.length > 0 && (
          <button
            type="button"
            className="btn small"
            onClick={() =>
              setPlan({ plans: Object.fromEntries(pots.map((p) => [p.id, Math.max(0, Math.round((avg.byPot[p.id] ?? 0) / 100) * 100)])) })
            }
          >
            Durchschnitt übernehmen
          </button>
        )}
        <Link to="/toepfe/neu" state={{ back: '/monat/planen', label: 'Planen' }} className="btn small">
          <Icon name="plus" plain /> Neuer Topf
        </Link>
      </div>
      <p className="footnote">
        {avg.months.length > 0
          ? `Ø ist der Durchschnitt aus ${avg.months.length === 1 ? 'dem abgeschlossenen Monat' : `den letzten ${avg.months.length} abgeschlossenen Monaten`} (${avg.months.map((m) => monthName(m)).join(', ')}). Übernommen wird er auf volle Euro gerundet.`
          : 'Der Durchschnitt erscheint, sobald ein Monat abgeschlossen ist.'}
      </p>
    </>
  );
}

function ProvideStep({ h, draft, setPlan, s, next }: StepProps) {
  const plan = draft.plan;
  const savings = savingsPots(h);
  const reserve = savings.find((p) => p.kind === 'reserve');
  const orientation = reserveOrientation(h, plan);
  const debts = loans(h, next.month).filter((l) => l.open > 0);
  return (
    <Columns word={<Verse verse={VERSES.ant} />}>
      <section className="card" aria-label="Zurücklegen">
        {savings.length === 0 && <p className="hint">Noch kein Sparziel und keine Rücklage. Unter Töpfe → Anlegen kommt eins dazu.</p>}
        {savings.map((p) => {
          const balance = savingsBalance(h, p.id);
          const needed = neededRate(h, p, next.month);
          let meta = `Zurückgelegt ${formatEuro(balance)}`;
          if (p.kind === 'goal' && p.target !== undefined) {
            meta = `${formatEuroShort(balance)} von ${formatEuroShort(p.target)}`;
            if (p.targetMonth && needed !== undefined)
              meta += needed > 0 ? ` · bis ${monthLong(p.targetMonth)} nötig ${formatEuroShort(needed)} im Monat` : ' · erreicht';
          }
          if (p.kind === 'reserve' && orientation > 0) meta += ` · drei Monate wären rund ${formatEuroShort(orientation)}`;
          if (balance < 0) meta += ` · ${formatEuroShort(-balance)} mehr ausgegeben, als zurückgelegt war`;
          return (
            <div key={p.id} className="plan-row">
              <span>
                <span className="plan-name">{p.name}</span>
                <span className="list-meta">{meta}</span>
              </span>
              <AmountField
                label={`${p.name}: zurücklegen`}
                hideLabel
                narrow
                emptyIsZero
                cents={plan.rates[p.id] ?? 0}
                onCents={(c) => setPlan({ rates: { ...plan.rates, [p.id]: c ?? 0 } })}
              />
            </div>
          );
        })}
        <Kv label="Zurückgelegt" cents={s.rates} total />
      </section>
      {reserve && s.free > 0 && (
        <button
          type="button"
          className="btn small"
          style={{ marginTop: 10 }}
          onClick={() => setPlan({ rates: { ...plan.rates, [reserve.id]: (plan.rates[reserve.id] ?? 0) + s.free } })}
        >
          Rest von {formatEuro(s.free)} zur {reserve.name} legen
        </button>
      )}
      {reserve && orientation > 0 && <p className="footnote">Drei Monate fester Kosten und Töpfe sind eine Orientierung für die Rücklage, kein Ziel.</p>}
      {debts.length > 0 && (
        <>
          <h3 className="assist-sub">Was wir schuldig sind</h3>
          <Verse verse={VERSES.owe} />
          <section className="card" aria-label="Was wir schuldig sind">
            {debts.map((l) => (
              <LoanCard key={l.fixedCost.id} s={l} />
            ))}
          </section>
          <p className="footnote">Die Raten stehen bei „Für das Haus sorgen“ unter den festen Kosten.</p>
        </>
      )}
    </Columns>
  );
}

const PARTS = [
  { key: 'giving', label: 'Gegeben', color: 'var(--gold)', step: 3 },
  { key: 'fixed', label: 'Für das Haus', color: 'var(--accent)', step: 4 },
  { key: 'pots', label: 'Töpfe', color: 'var(--sky)', step: 5 },
  { key: 'rates', label: 'Zurückgelegt', color: 'var(--done)', step: 6 },
] as const;

/** The ring "wofür das Anvertraute bestimmt ist": four parts, no target, no score. */
function Ring({ s }: { s: PlanSummary }) {
  const total = Math.max(s.available, s.distributed);
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg className="assist-ring" viewBox="0 0 140 140" role="img" aria-label="Wofür das Anvertraute bestimmt ist">
      <circle cx="70" cy="70" r={r} fill="none" stroke="var(--rule)" strokeWidth="16" />
      {total > 0 &&
        PARTS.map((p) => {
          const value = s[p.key];
          if (value <= 0) return null;
          const len = (value / total) * c;
          const el = (
            <circle
              key={p.key}
              cx="70"
              cy="70"
              r={r}
              fill="none"
              stroke={p.color}
              strokeWidth="16"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
            />
          );
          offset += len;
          return el;
        })}
    </svg>
  );
}

function OverviewStep({ h, draft, setPlan, s, go }: StepProps & { go: (step: number, short?: boolean) => void }) {
  const plan = draft.plan;
  const reserve = savingsPots(h).find((p) => p.kind === 'reserve');
  const changes = draft.short ? planChanges(h, toInput(draft), s.available) : [];
  return (
    <Columns word={<Verse verse={VERSES.tower} />}>
      {draft.short && (
        <section className="card" aria-label="Was anders ist">
          <div className="label-caps">Was anders ist</div>
          {changes.length === 0 ? <p className="hint">Nichts; alles wie im Vormonat.</p> : changes.map((c) => <p key={c}>{c}</p>)}
        </section>
      )}
      <section className="card assist-overview" aria-label="Der Monat im Ganzen">
        <Ring s={s} />
        <div>
          {PARTS.map((p) => (
            <div key={p.key} className="kv">
              <span>
                <i className="swatch" style={{ background: p.color }} aria-hidden="true" /> {p.label}
                {draft.short && (
                  <>
                    {' '}
                    <button type="button" className="link-like" onClick={() => go(p.step, false)}>
                      ändern
                    </button>
                  </>
                )}
              </span>
              <span className="num">{formatEuro(s[p.key])}</span>
            </div>
          ))}
          <Kv label="Noch frei" cents={s.free} total />
        </div>
      </section>
      {s.free !== 0 && (
        <p className="hint">
          {s.free > 0
            ? `Noch ${formatEuro(s.free)} frei. Leg sie in einen Topf oder zurück.`
            : `${formatEuro(-s.free)} mehr verteilt, als da ist. Nimm bei einem Topf oder beim Zurücklegen etwas weg.`}
        </p>
      )}
      {reserve && s.free > 0 && (
        <button
          type="button"
          className="btn small"
          style={{ marginBottom: 12 }}
          onClick={() => setPlan({ rates: { ...plan.rates, [reserve.id]: (plan.rates[reserve.id] ?? 0) + s.free } })}
        >
          {formatEuro(s.free)} zur {reserve.name} legen
        </button>
      )}
    </Columns>
  );
}
