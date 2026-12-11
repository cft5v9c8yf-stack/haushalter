import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAct } from '../../app/useAct';
import { nowIso, useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { addPot, setPotPlan } from '../../domain/actions';
import { addMonths, monthOf, monthName, type MonthId } from '../../domain/dates';
import { freeMoney, openMonth } from '../../domain/ledger';
import type { PotKind } from '../../domain/model';
import { formatEuro, type Cents } from '../../domain/money';
import { AmountField, Seg } from '../../ui/bits';
import { MonthSelect } from '../../ui/MonthSelect';
import { PageHead } from '../../ui/PageHeader';

const LABEL: Record<PotKind, string> = { monthly: 'Topf anlegen', goal: 'Sparziel anlegen', reserve: 'Rücklage anlegen' };

export function PotNewPage() {
  const h = useHousehold();
  const today = useToday();
  const act = useAct();
  const navigate = useNavigate();
  const month = openMonth(h);
  const hasReserve = h.pots.some((p) => p.kind === 'reserve' && !p.archived);
  const [kind, setKind] = useState<PotKind>('monthly');
  // From the planning assistant: back there afterwards.
  const back = (useLocation().state as { back?: string; label?: string } | null) ?? {};
  const backTo = back.back ?? '/toepfe';
  const [name, setName] = useState('');
  const [plan, setPlan] = useState<Cents | null>(null);
  const [target, setTarget] = useState<Cents | null>(null);
  const [targetMonth, setTargetMonth] = useState<MonthId | ''>('');
  const options = [
    { value: 'monthly', label: 'Laufender Topf' },
    { value: 'goal', label: 'Sparziel' },
    ...(hasReserve ? [] : [{ value: 'reserve', label: 'Rücklage' }]),
  ] as { value: PotKind; label: string }[];
  const free = month ? freeMoney(h, month) : 0;
  const valid = name.trim() !== '' && (plan === null || plan >= 0) && (kind !== 'goal' || target === null || target > 0);

  const submit = async () => {
    if (!valid) return;
    const ok = await act((x) => {
      const { household, pot } = addPot(
        x,
        { name, kind, target: kind === 'goal' && target ? target : undefined, targetMonth: kind === 'goal' && targetMonth ? targetMonth : undefined },
        nowIso(),
      );
      return kind === 'monthly' && month && plan ? setPotPlan(household, pot.id, plan) : household;
    }, 'Angelegt');
    if (ok) void navigate(backTo, { replace: true });
  };

  return (
    <>
      <PageHead title="Anlegen" back={{ to: backTo, label: back.label ?? 'Töpfe' }} />
      <Seg label="Was anlegen" value={kind} options={options} onChange={setKind} full />
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="field">
          <label htmlFor="pot-name">Name</label>
          <input id="pot-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </div>
        {kind === 'monthly' && month && (
          <AmountField
            label={`Plan für ${monthName(month.id)} (freiwillig)`}
            cents={plan}
            onCents={setPlan}
            hint={
              free > 0
                ? `Kommt aus dem noch nicht Verteilten (${formatEuro(free)}). Sonst planst du ihn beim nächsten Monat ein.`
                : 'Ohne Betrag bleibt er in diesem Monat leer; du planst ihn beim nächsten Monat ein.'
            }
          />
        )}
        {kind === 'goal' && (
          <>
            <AmountField label="Ziel (freiwillig)" cents={target} onCents={setTarget} />
            <MonthSelect label="Bis (freiwillig)" value={targetMonth} onChange={setTargetMonth} from={addMonths(monthOf(today), 1)} optional />
            <p className="field-hint">Das Geld soll da sein, wenn dieser Monat beginnt. Die Rate setzt du beim Planen des Monats.</p>
          </>
        )}
        {kind === 'reserve' && <p className="field-hint">Für Größeres, ohne festes Ziel. Was du zurücklegst, setzt du beim Planen des Monats.</p>}
        <button type="submit" className="btn primary wide" style={{ marginTop: 16 }} disabled={!valid}>
          {LABEL[kind]}
        </button>
      </form>
    </>
  );
}
