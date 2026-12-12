import { LoadBackup } from '../more/BackupPage';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useToast } from '../../app/Toast';
import { nowIso, useToday } from '../../app/useToday';
import { useStore } from '../../data/StoreContext';
import { RuleError } from '../../domain/actions';
import { addMonths, monthName, monthOf, type MonthId } from '../../domain/dates';
import { formatEuro, type Cents } from '../../domain/money';
import { DEFAULT_POTS, DEFAULT_SAVINGS, previewSetup, setupHousehold, type SetupInput } from '../../domain/setup';
import { VERSES } from '../../content/verses';
import { AmountField, Seg, Verse } from '../../ui/bits';
import { AppLogo } from '../../ui/AppLogo';
import { DaySelect, MonthOfYearSelect } from '../../ui/DaySelect';
import { Icon } from '../../ui/Icons';
import { MonthSelect } from '../../ui/MonthSelect';

interface FixedRow {
  key: string;
  name: string;
  amount: Cents | null;
  day: number;
  rhythm: 'monthly' | 'yearly';
  month: number;
  paid: boolean;
}
interface PotRow {
  key: string;
  name: string;
  plan: Cents | null;
  spent: Cents | null;
  buffer?: boolean;
}
interface SavingRow {
  key: string;
  name: string;
  kind: 'goal' | 'reserve';
  saved: Cents | null;
  target: Cents | null;
  targetMonth: MonthId | '';
  rate: Cents | null;
}
interface AccountRow {
  key: string;
  name: string;
  balance: Cents | null;
}
interface Draft {
  step: number;
  giving: Cents | null;
  given: boolean;
  fixed: FixedRow[];
  pots: PotRow[];
  savings: SavingRow[];
  accounts: AccountRow[];
  cash: Cents | null;
}

const KEY = 'hh:setup';
let n = 0;
const key = () => `${Date.now().toString(36)}-${n++}`;

function freshDraft(): Draft {
  return {
    step: 0,
    giving: null,
    given: false,
    fixed: [],
    pots: DEFAULT_POTS.map((p) => ({ key: key(), name: p.name, plan: null, spent: null, buffer: p.buffer })),
    savings: DEFAULT_SAVINGS.map((s) => ({ key: key(), name: s.name, kind: s.kind, saved: null, target: null, targetMonth: '', rate: null })),
    accounts: [{ key: key(), name: 'Girokonto', balance: null }],
    cash: null,
  };
}

function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Draft & { account?: Cents | null };
      // A draft from before 0.5.0 had one account.
      if (!saved.accounts) saved.accounts = [{ key: key(), name: 'Girokonto', balance: saved.account ?? null }];
      delete saved.account;
      return { ...freshDraft(), ...saved };
    }
  } catch {
    // A broken draft: start afresh.
  }
  return freshDraft();
}

const STEPS = ['Spenden', 'Feste Kosten', 'Töpfe', 'Sparziele', 'Konten und Bargeld'] as const;

/** Rows the person added but left completely empty: they don't count and are dropped on "Weiter". */
export function withoutBlankRows(d: Draft): Draft {
  return {
    ...d,
    fixed: d.fixed.filter((f) => f.name.trim() || f.amount),
    pots: d.pots.filter((p) => p.buffer || p.name.trim() || p.plan || p.spent),
    savings: d.savings.filter((s) => s.name.trim() || s.saved || s.rate || s.target),
    accounts: d.accounts.filter((a, i) => i === 0 || a.name.trim() || a.balance !== null),
  };
}

export function toInput(d: Draft, today: string): SetupInput {
  return {
    today,
    giving: d.giving ?? 0,
    givenThisMonth: d.given,
    fixed: d.fixed.map((f) => ({
      name: f.name,
      amount: f.amount ?? 0,
      day: f.day,
      rhythm: f.rhythm,
      month: f.rhythm === 'yearly' ? f.month : undefined,
      paidThisMonth: f.paid,
    })),
    pots: d.pots.map((p) => ({ name: p.name, plan: p.plan ?? 0, spent: p.spent ?? 0, buffer: p.buffer })),
    savings: d.savings.map((s) => ({
      name: s.name,
      kind: s.kind,
      saved: s.saved ?? 0,
      target: s.kind === 'goal' && s.target ? s.target : undefined,
      targetMonth: s.kind === 'goal' && s.targetMonth ? s.targetMonth : undefined,
      rate: s.rate ?? 0,
    })),
    accounts: d.accounts.map((a) => ({ name: a.name, balance: a.balance ?? 0 })),
    cash: d.cash ?? 0,
  };
}

export function SetupPage() {
  const store = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const today = useToday();
  const month = monthOf(today);
  const [d, setD] = useState<Draft>(loadDraft);
  const [busy, setBusy] = useState(false);
  // Counts presses on "Weiter" while something is missing; then the missing fields are marked.
  const [tries, setTries] = useState(0);
  // The row just added gets the cursor in its name field.
  const [added, setAdded] = useState('');
  const missing = tries > 0;

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(d));
    } catch {
      // Without storage the draft lives only while the page is open.
    }
  }, [d]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [d.step]);
  useEffect(() => {
    if (tries > 0) document.querySelector<HTMLElement>('main [aria-invalid="true"]')?.focus();
  }, [tries]);

  if (store.household.settings.setupDone) {
    return (
      <div className="wrap">
        <main>
          <p className="hint">Haushalter ist schon eingerichtet.</p>
          <button type="button" className="btn primary wide" onClick={() => void navigate('/', { replace: true })}>
            Zu Heute
          </button>
        </main>
      </div>
    );
  }

  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const go = (step: number) => {
    setTries(0);
    set({ step });
  };
  const showMissing = () => setTries((t) => t + 1);
  const mName = monthName(month);
  // Validity is judged without the empty rows; they disappear when "Weiter" is pressed.
  const c = withoutBlankRows(d);
  const tryNext = (ok: boolean) => {
    setD((x) => withoutBlankRows(x));
    if (ok) go(d.step + 1);
    else showMissing();
  };

  const fixedOk = c.fixed.every((f) => f.name.trim() && f.amount !== null && f.amount > 0);
  const potsOk = c.pots.length > 0 && c.pots.every((p) => p.name.trim() && (p.plan ?? 0) >= 0 && (p.spent ?? 0) >= 0);
  const savingsOk = c.savings.every((s) => s.name.trim());
  const accountNames = c.accounts.map((a) => a.name.trim().toLowerCase());
  const accountsOk = c.accounts.every((a) => a.balance !== null && a.name.trim()) && new Set(accountNames).size === accountNames.length;
  const preview = previewSetup(toInput(c, today));

  const finish = async () => {
    setBusy(true);
    try {
      const h = setupHousehold(toInput(c, today), nowIso());
      await store.replace(h);
      try {
        localStorage.removeItem(KEY);
      } catch {
        // nothing to clean
      }
      void navigate('/', { replace: true });
    } catch (e) {
      toast(e instanceof RuleError ? e.message : 'Nicht gespeichert. Versuch es noch einmal.');
      setBusy(false);
    }
  };

  const nav = (canGo: boolean, next = 'Weiter') => (
    <div className="button-row" style={{ marginTop: 18 }}>
      {d.step > 0 && (
        <button type="button" className="btn" onClick={() => go(d.step - 1)}>
          Zurück
        </button>
      )}
      <button type="button" className="btn primary" onClick={() => tryNext(canGo)}>
        {next}
      </button>
    </div>
  );

  return (
    <div className="wrap" style={{ paddingBottom: 'calc(var(--safe-bottom) + 40px)' }}>
      <header className="top">
        <div className="top-row">
          <h1 className="top-title">{d.step === 0 ? 'Willkommen' : STEPS[d.step - 1]}</h1>
        </div>
        {d.step > 0 && <p className="top-line">Einrichtung · Schritt {d.step} von {STEPS.length}</p>}
      </header>
      <main>
        {d.step === 0 && (
          <>
            <div className="logo-head">
              <AppLogo />
              <div>
                <div style={{ fontSize: '1.3rem', fontWeight: 600 }}>Haushalter</div>
                <div className="muted sans small">Ein ehrlicher Überblick über dein Geld</div>
              </div>
            </div>
            <Verse verse={VERSES.steward} />
            <p>
              Jeden Monat gilt dieselbe Reihenfolge: zuerst geben, dann feste Kosten, dann Töpfe, dann zurücklegen. In dieser Reihenfolge richtest du Haushalter jetzt ein.
            </p>
            <p className="hint">
              Kontostand und Buchungen trägst du von Hand ein. Alles bleibt auf diesem Gerät. Wo du einen Betrag noch nicht weißt, lass das Feld leer; du kannst alles später ändern.
            </p>
            <button type="button" className="btn primary wide" onClick={() => go(1)}>
              Einrichtung beginnen
            </button>
            <p className="hint" style={{ marginTop: 20 }}>
              Schon eine Sicherung von Haushalter? Dann lädst du sie statt der Einrichtung.
            </p>
            <LoadBackup label="Sicherung laden" quiet />
          </>
        )}

        {d.step === 1 && (
          <>
            <Verse verse={VERSES.giver} />
            <section className="card">
              <AmountField label="Spenden im Monat" cents={d.giving} onCents={(giving) => set({ giving })} hint="Wird jeden Monat am Anfang zuerst gegeben." />
              {(d.giving ?? 0) > 0 && (
                <label className="check-line">
                  <input type="checkbox" checked={d.given} onChange={(e) => set({ given: e.target.checked })} />
                  Im {mName} schon gegeben
                </label>
              )}
            </section>
            {nav(d.giving === null || d.giving >= 0)}
          </>
        )}

        {d.step === 2 && (
          <>
            <p className="hint">Lastschriften und Daueraufträge: Miete, Strom, Versicherungen, Abos. Auch was nur einmal im Jahr kommt.</p>
            {d.fixed.map((f, i) => {
              const upd = (patch: Partial<FixedRow>) => set({ fixed: d.fixed.map((x) => (x.key === f.key ? { ...x, ...patch } : x)) });
              const due = f.rhythm === 'monthly' || f.month === Number(month.slice(5));
              return (
                <section key={f.key} className="setup-block" aria-label={f.name || `Feste Ausgabe ${i + 1}`}>
                  <div className="setup-block-head">
                    <input
                      className="input"
                      aria-label="Name"
                      placeholder="Name, z. B. Miete"
                      autoFocus={f.key === added}
                      value={f.name}
                      aria-invalid={(missing && !f.name.trim()) || undefined}
                      onChange={(e) => upd({ name: e.target.value })}
                    />
                    <button type="button" className="icon-btn" aria-label="Entfernen" onClick={() => set({ fixed: d.fixed.filter((x) => x.key !== f.key) })}>
                      <Icon name="trash" plain />
                    </button>
                  </div>
                  {missing && !f.name.trim() && <p className="field-error">Hier fehlt noch der Name.</p>}
                  <div className="two-col">
                    <AmountField label="Betrag" cents={f.amount} onCents={(amount) => upd({ amount })} missing={missing && !(f.amount && f.amount > 0)} />
                    <DaySelect id={`day-${f.key}`} value={f.day} onChange={(day) => upd({ day })} />
                  </div>
                  {missing && !(f.amount && f.amount > 0) && <p className="field-error">Hier fehlt noch der Betrag.</p>}
                  <div className="field">
                    <Seg
                      label="Rhythmus"
                      value={f.rhythm}
                      options={[
                        { value: 'monthly', label: 'Jeden Monat' },
                        { value: 'yearly', label: 'Einmal im Jahr' },
                      ]}
                      onChange={(rhythm) => upd({ rhythm })}
                    />
                  </div>
                  {f.rhythm === 'yearly' && <MonthOfYearSelect id={`m-${f.key}`} value={f.month} onChange={(m) => upd({ month: m })} label="Im Monat" />}
                  {due && (
                    <label className="check-line">
                      <input type="checkbox" checked={f.paid} onChange={(e) => upd({ paid: e.target.checked })} />
                      Im {mName} schon abgebucht
                    </label>
                  )}
                </section>
              );
            })}
            <button
              type="button"
              className="btn wide"
              onClick={() => {
                const k = key();
                setAdded(k);
                set({ fixed: [...d.fixed, { key: k, name: '', amount: null, day: 1, rhythm: 'monthly', month: 1, paid: false }] });
              }}
            >
              <Icon name="plus" plain /> Feste Ausgabe hinzufügen
            </button>
            {!fixedOk && (
              <p className="field-hint">Jede feste Ausgabe braucht einen Namen und einen Betrag. Leere Zeilen fallen beim Weitergehen weg.</p>
            )}
            {nav(fixedOk)}
          </>
        )}

        {d.step === 3 && (
          <>
            <p className="hint">
              Was du im Monat für den Alltag einplanst. Weil der {mName} schon läuft, trägst du dazu ein, was du daraus in diesem Monat schon ausgegeben hast.
            </p>
            {d.pots.map((p) => {
              const upd = (patch: Partial<PotRow>) => set({ pots: d.pots.map((x) => (x.key === p.key ? { ...x, ...patch } : x)) });
              return (
                <section key={p.key} className="setup-block" aria-label={p.name || 'Topf'}>
                  <div className="setup-block-head">
                    <input
                      className="input"
                      aria-label="Name des Topfs"
                      value={p.name}
                      aria-invalid={(missing && !p.name.trim()) || undefined}
                      onChange={(e) => upd({ name: e.target.value })}
                    />
                    {!p.buffer && (
                      <button type="button" className="icon-btn" aria-label="Entfernen" onClick={() => set({ pots: d.pots.filter((x) => x.key !== p.key) })}>
                        <Icon name="trash" plain />
                      </button>
                    )}
                  </div>
                  {missing && !p.name.trim() && <p className="field-error">Hier fehlt noch der Name.</p>}
                  <div className="two-col">
                    <AmountField label="Plan im Monat" cents={p.plan} onCents={(plan) => upd({ plan })} />
                    <AmountField label={`Schon ausgegeben`} cents={p.spent} onCents={(spent) => upd({ spent })} />
                  </div>
                  {p.buffer && <p className="field-hint">Für Unvorhergesehenes, auch wenn du ihn umbenennst. Hier landet auch ein Ausgleich, wenn Konto oder Bargeld beim Abgleich nicht stimmen.</p>}
                </section>
              );
            })}
            <button type="button" className="btn wide" onClick={() => set({ pots: [...d.pots.slice(0, -1), { key: key(), name: '', plan: null, spent: null }, ...d.pots.slice(-1)] })}>
              <Icon name="plus" plain /> Topf hinzufügen
            </button>
            {nav(potsOk)}
          </>
        )}

        {d.step === 4 && (
          <>
            <p className="hint">Was du für Größeres zurücklegst: Sparziele mit Ziel und Datum, und die Rücklage ohne festes Ziel.</p>
            {d.savings.map((s) => {
              const upd = (patch: Partial<SavingRow>) => set({ savings: d.savings.map((x) => (x.key === s.key ? { ...x, ...patch } : x)) });
              return (
                <section key={s.key} className="setup-block" aria-label={s.name || 'Sparziel'}>
                  <div className="setup-block-head">
                    <Icon name={s.kind === 'goal' ? 'goal' : 'reserve'} />
                    <input
                      className="input"
                      aria-label="Name"
                      value={s.name}
                      aria-invalid={(missing && !s.name.trim()) || undefined}
                      onChange={(e) => upd({ name: e.target.value })}
                    />
                    <button type="button" className="icon-btn" aria-label="Entfernen" onClick={() => set({ savings: d.savings.filter((x) => x.key !== s.key) })}>
                      <Icon name="trash" plain />
                    </button>
                  </div>
                  {missing && !s.name.trim() && <p className="field-error">Hier fehlt noch der Name.</p>}
                  <div className="two-col">
                    <AmountField label="Schon zurückgelegt" cents={s.saved} onCents={(saved) => upd({ saved })} />
                    <AmountField label="Rate im Monat" cents={s.rate} onCents={(rate) => upd({ rate })} />
                  </div>
                  {s.kind === 'goal' && (
                    <>
                      <AmountField label="Ziel (freiwillig)" cents={s.target} onCents={(target) => upd({ target })} />
                      <MonthSelect label="Bis (freiwillig)" value={s.targetMonth} onChange={(targetMonth) => upd({ targetMonth })} from={addMonths(month, 1)} optional />
                    </>
                  )}
                  {s.kind === 'reserve' && <p className="field-hint">Für Größeres, ohne festes Ziel.</p>}
                </section>
              );
            })}
            <button
              type="button"
              className="btn wide"
              onClick={() => set({ savings: [...d.savings, { key: key(), name: '', kind: 'goal', saved: null, target: null, targetMonth: '', rate: null }] })}
            >
              <Icon name="plus" plain /> Sparziel hinzufügen
            </button>
            {!d.savings.some((s) => s.kind === 'reserve') && (
              <button
                type="button"
                className="btn wide"
                style={{ marginTop: 8 }}
                onClick={() => set({ savings: [...d.savings, { key: key(), name: 'Rücklage', kind: 'reserve', saved: null, target: null, targetMonth: '', rate: null }] })}
              >
                <Icon name="plus" plain /> Rücklage hinzufügen
              </button>
            )}
            <p className="field-hint">Die Rate zählt ab dem nächsten Monat. Was im {mName} schon zurückgelegt ist, steht bei „Schon zurückgelegt“.</p>
            {nav(savingsOk)}
          </>
        )}

        {d.step === 5 && (
          <>
            <p className="hint">So, wie es heute ist: der Stand auf dem Konto und wie viel Bargeld du hast. Hast du mehrere Girokonten, leg jedes an.</p>
            {d.accounts.map((a, i) => {
              const upd = (patch: Partial<AccountRow>) => set({ accounts: d.accounts.map((x) => (x.key === a.key ? { ...x, ...patch } : x)) });
              const lower = a.name.trim().toLowerCase();
              const nameProblem = !lower ? 'Hier fehlt noch der Name.' : d.accounts.findIndex((x) => x.name.trim().toLowerCase() === lower) !== i ? 'Diesen Namen hat schon ein anderes Konto.' : '';
              return (
                <section key={a.key} className="setup-block" aria-label={a.name || 'Konto'}>
                  {d.accounts.length > 1 && (
                    <div className="setup-block-head">
                      <input
                        className="input"
                        aria-label="Name des Kontos"
                        value={a.name}
                        aria-invalid={(missing && !!nameProblem) || undefined}
                        onChange={(e) => upd({ name: e.target.value })}
                      />
                      {i > 0 && (
                        <button type="button" className="icon-btn" aria-label="Entfernen" onClick={() => set({ accounts: d.accounts.filter((x) => x.key !== a.key) })}>
                          <Icon name="trash" plain />
                        </button>
                      )}
                    </div>
                  )}
                  {missing && nameProblem && <p className="field-error">{nameProblem}</p>}
                  <AmountField
                    label="Kontostand"
                    cents={a.balance}
                    onCents={(balance) => upd({ balance })}
                    allowNegative
                    missing={missing && a.balance === null}
                    hint={missing && a.balance === null ? 'Hier fehlt noch der Kontostand. Ist das Konto leer, schreib 0.' : undefined}
                  />
                  {i === 0 && d.accounts.length > 1 && <p className="field-hint">Das erste ist das Hauptkonto: Von ihm gehen Spende und feste Kosten ab. Das lässt sich später ändern.</p>}
                </section>
              );
            })}
            <button type="button" className="btn wide" onClick={() => set({ accounts: [...d.accounts, { key: key(), name: '', balance: null }] })}>
              <Icon name="plus" plain /> Weiteres Konto hinzufügen
            </button>
            <section className="card">
              <AmountField
                label="Bargeld"
                cents={d.cash}
                onCents={(cash) => set({ cash })}
                missing={missing && d.cash === null}
                hint={missing && d.cash === null ? 'Hier fehlt noch, wie viel Bargeld du hast. Hast du keins, schreib 0.' : undefined}
              />
            </section>
            <section className="card" aria-label="Zusammenfassung">
              <div className="kv">
                <span>{d.accounts.length > 1 ? 'Konten' : 'Konto'} und Bargeld</span>
                <span>{formatEuro(preview.holdings)}</span>
              </div>
              <div className="kv">
                <span>Zurückgelegt</span>
                <span>{formatEuro(preview.saved)}</span>
              </div>
              <div className="kv">
                <span>Noch in den Töpfen</span>
                <span>{formatEuro(preview.rests)}</span>
              </div>
              <div className="kv">
                <span>Feste Kosten noch offen</span>
                <span>{formatEuro(preview.openFixed)}</span>
              </div>
              {preview.openGiving > 0 && (
                <div className="kv">
                  <span>Spende noch offen</span>
                  <span>{formatEuro(preview.openGiving)}</span>
                </div>
              )}
              <div className="kv total">
                <span>Noch nicht verteilt</span>
                <span>{formatEuro(preview.notDistributed)}</span>
              </div>
            </section>
            <p className="hint">
              {d.accounts.every((a) => a.balance === null)
                ? 'Trag oben ein, was heute auf dem Konto und in bar da ist.'
                : preview.notDistributed >= 0
                  ? 'Was noch nicht verteilt ist, verteilst du beim Abschluss des Monats mit, oder du legst es vorher zurück.'
                  : `Es ist ${formatEuro(-preview.notDistributed)} mehr verplant, als da ist: in den Töpfen, im Zurückgelegten und bei dem, was noch offen ist. Du kannst die Pläne ändern oder es beim Abschluss ausgleichen.`}
            </p>
            <div className="button-row" style={{ marginTop: 18 }}>
              <button type="button" className="btn" onClick={() => go(4)}>
                Zurück
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={busy}
                onClick={() => {
                  if (accountsOk && d.cash !== null && d.cash >= 0) return void finish();
                  setD((x) => withoutBlankRows(x));
                  showMissing();
                }}
              >
                Einrichtung abschließen
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
