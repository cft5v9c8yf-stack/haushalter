import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAct } from '../../app/useAct';
import { useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { isValidIsoDate, monthNameShort, firstDay, monthOf } from '../../domain/dates';
import { deleteEvaluation, evaluate, evaluationName, PERIODS, periodText, saveEvaluation, type PeriodKind } from '../../domain/evaluation';
import type { EvaluationPeriod } from '../../domain/model';
import { formatEuro, formatEuroWhole } from '../../domain/money';
import { tagUses } from '../../domain/tags';
import { ask } from '../../app/ask';
import { Bar, Seg, Sheet } from '../../ui/bits';
import { Icon } from '../../ui/Icons';
import { PageHead } from '../../ui/PageHeader';
import { BookingRow } from '../week/WeekPage';

/** From this many tags on, a field to look for one. */
const MANY_TAGS = 16;

const samePeriod = (a: EvaluationPeriod, b: EvaluationPeriod) =>
  a.kind === b.kind && (a.kind !== 'range' || (b.kind === 'range' && a.from === b.from && a.to === b.to));

export function EvaluationPage() {
  const h = useHousehold();
  const today = useToday();
  const act = useAct();
  const [params, setParams] = useSearchParams();
  const saved = h.settings.evaluations ?? [];
  const current = saved.find((e) => e.id === params.get('id'));

  const [tags, setTags] = useState<string[]>(current?.tags ?? []);
  const [all, setAll] = useState(current?.all ?? false);
  const [period, setPeriod] = useState<EvaluationPeriod>(current?.period ?? { kind: 'month' });
  const [search, setSearch] = useState('');
  const [naming, setNaming] = useState(false);

  // Opening a saved evaluation (or a new one) sets the choices.
  const currentId = current?.id;
  useEffect(() => {
    const e = saved.find((x) => x.id === currentId);
    setTags(e?.tags ?? []);
    setAll(e?.all ?? false);
    setPeriod(e?.period ?? { kind: 'month' });
    // Only when another evaluation is opened, not when it is saved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  const uses = tagUses(h);
  const shown = search.trim() ? uses.filter((u) => u.tag.toLocaleLowerCase('de').includes(search.trim().toLocaleLowerCase('de'))) : uses;
  // Chosen tags that no entry carries any more stay choosable, so they can be taken off.
  const lost = tags.filter((t) => !uses.some((u) => u.tag.toLocaleLowerCase('de') === t.toLocaleLowerCase('de')));
  const toggle = (t: string) => setTags((list) => (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]));

  const periodOk = period.kind !== 'range' || (isValidIsoDate(period.from) && isValidIsoDate(period.to));
  const result = useMemo(() => (tags.length && periodOk ? evaluate(h, { tags, all, period }, today) : null), [h, tags, all, period, periodOk, today]);
  const changed = current ? current.tags.join('\n') !== tags.join('\n') || !!current.all !== (all && tags.length > 1) || !samePeriod(current.period, period) : true;
  const years = result ? new Set(result.months.map((m) => m.month.slice(0, 4))).size > 1 : false;
  const max = result ? Math.max(1, ...result.months.map((m) => m.spent)) : 1;

  const choosePeriod = (kind: PeriodKind) =>
    setPeriod(kind === 'range' ? { kind, from: period.kind === 'range' ? period.from : firstDay(monthOf(today)), to: period.kind === 'range' ? period.to : today } : { kind });

  return (
    <>
      <PageHead title="Auswertungen" line="Was für bestimmte Tags ausgegeben wurde" back={{ to: '/mehr', label: 'Mehr' }} />

      {saved.length > 0 && (
        <>
          <h2>Gespeichert</h2>
          <section className="list" aria-label="Gespeicherte Auswertungen">
            {saved.map((e) => {
              const r = evaluate(h, e, today);
              return (
                <Link key={e.id} to={`?id=${e.id}`} replace className="list-row" aria-current={e.id === currentId ? 'true' : undefined}>
                  <span className="list-main">
                    <span className="list-title">{e.name}</span>
                    <span className="list-meta">{periodText(e.period, today)}</span>
                  </span>
                  <span className="list-end num">{formatEuro(r.total)}</span>
                </Link>
              );
            })}
          </section>
        </>
      )}

      <div className="section-head">
        <h2>{current ? current.name : saved.length ? 'Neue Auswertung' : 'Tags'}</h2>
        {current && (
          <Link to="/mehr/auswertungen" replace className="btn small">
            Neue Auswertung
          </Link>
        )}
      </div>

      {uses.length === 0 && lost.length === 0 ? (
        <p className="hint">
          Noch hat kein Eintrag einen Tag. Beim Eintragen einer Ausgabe schreibst du unter „Wofür“, wofür sie war, etwa „Aldi“. Danach kannst du hier
          auswerten, wie viel dafür ausgegeben wurde.
        </p>
      ) : (
        <>
          {uses.length >= MANY_TAGS && (
            <div className="field">
              <label htmlFor="tag-search" className="visually-hidden">
                Tag suchen
              </label>
              <input id="tag-search" className="input" placeholder="Tag suchen" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" />
            </div>
          )}
          <div className="tag-suggest" role="group" aria-label="Tags">
            {[...lost, ...shown.map((u) => u.tag)].map((t) => (
              <button key={t} type="button" className="tag-chip" aria-pressed={tags.includes(t)} onClick={() => toggle(t)}>
                <Icon name={tags.includes(t) ? 'check' : 'plus'} plain />
                {t}
              </button>
            ))}
          </div>
          {tags.length > 1 && (
            <div className="field">
              <Seg
                label="Welche Einträge zählen"
                value={all ? 'all' : 'any'}
                options={[
                  { value: 'any', label: 'Mit einem der Tags' },
                  { value: 'all', label: 'Mit allen Tags' },
                ]}
                onChange={(v) => setAll(v === 'all')}
                full
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="period">Zeitraum</label>
            <select id="period" className="input" value={period.kind} onChange={(e) => choosePeriod(e.target.value as PeriodKind)}>
              {PERIODS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          {period.kind === 'range' && (
            <div className="field-pair">
              <div className="field">
                <label htmlFor="from">Vom</label>
                <input id="from" type="date" className="input" value={period.from} onChange={(e) => setPeriod({ ...period, from: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="to">Bis zum</label>
                <input id="to" type="date" className="input" value={period.to} onChange={(e) => setPeriod({ ...period, to: e.target.value })} />
              </div>
            </div>
          )}

          {!result ? (
            <p className="hint">{tags.length ? 'Wähle zwei gültige Tage.' : 'Wähle einen oder mehrere Tags.'}</p>
          ) : (
            <>
              <section className="card" aria-label="Ergebnis">
                <div className="label-caps">{periodText(period, today)}</div>
                <div className="big-sum">{formatEuro(result.total)}</div>
                <div className="kv">
                  <span>Einträge</span>
                  <span className="num">{result.entries.length}</span>
                </div>
                {result.months.length > 1 && (
                  <div className="kv">
                    <span>Im Durchschnitt je Monat</span>
                    <span className="num">{formatEuro(result.perMonth)}</span>
                  </div>
                )}
              </section>

              {result.months.length > 1 && (
                <>
                  <h2>Verlauf</h2>
                  <section className={`card${years ? ' hbar-years' : ''}`} aria-label="Verlauf über die Monate">
                    {result.months.map((m) => (
                      <div key={m.month} className="hbar-row">
                        <span>
                          {monthNameShort(m.month)}
                          {years ? ` ${m.month.slice(2, 4)}` : ''}
                        </span>
                        <Bar value={m.spent} max={max} />
                        <span className="num">{formatEuroWhole(m.spent)}</span>
                      </div>
                    ))}
                  </section>
                </>
              )}

              <h2>Einträge</h2>
              <section className="list" aria-label="Einträge der Auswertung">
                {result.entries.length === 0 && <p className="list-empty">In diesem Zeitraum hat kein Eintrag {tags.length > 1 ? 'diese Tags' : 'diesen Tag'}.</p>}
                {result.entries.map((b) => (
                  <BookingRow key={b.id} h={h} b={b} withDay="date" />
                ))}
              </section>

              <div className="button-row">
                {changed && (
                  <button type="button" className="btn primary wide" onClick={() => setNaming(true)}>
                    {current ? 'Änderungen speichern' : 'Auswertung speichern'}
                  </button>
                )}
                {current && (
                  <button
                    type="button"
                    className="btn"
                    onClick={async () => {
                      if (!ask(`Die Auswertung „${current.name}“ löschen? Die Einträge und ihre Tags bleiben.`)) return;
                      if (await act((x) => deleteEvaluation(x, current.id), 'Gelöscht')) setParams({}, { replace: true });
                    }}
                  >
                    Auswertung löschen
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}

      {naming && (
        <NameSheet
          initial={current?.name ?? evaluationName(tags, all)}
          editing={!!current}
          onClose={() => setNaming(false)}
          onSave={async (name) => {
            let id = current?.id;
            const ok = await act((x) => {
              const next = saveEvaluation(x, { id, name, tags, all, period });
              id = next.settings.evaluations!.find((e) => e.name === name.replace(/\s+/g, ' ').trim())!.id;
              return next;
            }, 'Gespeichert');
            if (!ok) return;
            setNaming(false);
            if (id && id !== current?.id) setParams({ id }, { replace: true });
          }}
        />
      )}
    </>
  );
}

function NameSheet({ initial, editing, onClose, onSave }: { initial: string; editing: boolean; onClose: () => void; onSave: (name: string) => void }) {
  const [name, setName] = useState(initial);
  return (
    <Sheet title={editing ? 'Änderungen speichern' : 'Auswertung speichern'} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSave(name);
        }}
      >
        <div className="field">
          <label htmlFor="evaluation-name">Name</label>
          <input id="evaluation-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" autoFocus />
        </div>
        <button type="submit" className="btn primary wide" style={{ marginTop: 14 }} disabled={!name.trim()}>
          Unter diesem Namen speichern
        </button>
      </form>
    </Sheet>
  );
}
