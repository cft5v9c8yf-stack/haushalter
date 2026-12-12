import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ask } from '../../app/ask';
import { useAct } from '../../app/useAct';
import { useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { firstDay, isValidIsoDate, monthNameShort, monthOf } from '../../domain/dates';
import { deleteEvaluation, evaluate, evaluationName, PERIODS, periodText, saveEvaluation, type PeriodKind } from '../../domain/evaluation';
import type { Evaluation, EvaluationPeriod } from '../../domain/model';
import { formatEuro, formatEuroWhole } from '../../domain/money';
import { tagUses } from '../../domain/tags';
import { Bar, Seg, Sheet } from '../../ui/bits';
import { PageHead } from '../../ui/PageHeader';
import { TagField } from '../../ui/TagField';
import { BookingRow } from '../week/WeekPage';

/** The entries shown at first; the rest behind a button. */
const FIRST_ENTRIES = 5;

const samePeriod = (a: EvaluationPeriod, b: EvaluationPeriod) =>
  a.kind === b.kind && (a.kind !== 'range' || (b.kind === 'range' && a.from === b.from && a.to === b.to));

const periodLabel = (p: EvaluationPeriod) => PERIODS.find((x) => x.value === p.kind)!.label;

/** The saved evaluations, each with what it comes to now. */
export function EvaluationsPage() {
  const h = useHousehold();
  const today = useToday();
  const saved = h.settings.evaluations ?? [];
  const noTags = tagUses(h).length === 0;
  return (
    <>
      <PageHead title="Auswertungen" line="Wie viel wofür ausgegeben wurde" back={{ to: '/mehr', label: 'Mehr' }} />
      {saved.length === 0 ? (
        <p className="hint">
          {noTags
            ? 'Noch hat kein Eintrag einen Tag. Beim Eintragen einer Ausgabe schreibst du unter „Wofür“, wofür sie war, etwa „Aldi“. Danach kannst du hier auswerten, wie viel dafür ausgegeben wurde.'
            : 'Eine Auswertung zählt zusammen, was für bestimmte Tags ausgegeben wurde, etwa für „Aldi“ im ganzen Jahr. Du kannst sie unter einem Namen speichern.'}
        </p>
      ) : (
        <section className="list" aria-label="Gespeicherte Auswertungen">
          {saved.map((e) => (
            <Link key={e.id} to={`/mehr/auswertungen/${e.id}`} className="list-row">
              <span className="list-main">
                <span className="list-title one-line">{e.name}</span>
                <span className="list-meta one-line">{periodLabel(e.period)}</span>
              </span>
              <span className="list-end num">{formatEuro(evaluate(h, e, today).total)}</span>
            </Link>
          ))}
        </section>
      )}
      {!noTags && (
        <Link to="/mehr/auswertungen/neu" className="btn wide" style={{ marginTop: 16 }}>
          Neue Auswertung
        </Link>
      )}
    </>
  );
}

/** One evaluation: the result first, what it counts beneath. */
export function EvaluationPage() {
  const { id } = useParams();
  const h = useHousehold();
  const saved = (h.settings.evaluations ?? []).find((e) => e.id === id);
  if (id !== 'neu' && !saved)
    return (
      <>
        <PageHead title="Auswertung" back={{ to: '/mehr/auswertungen', label: 'Auswertungen' }} />
        <p className="hint">Diese Auswertung gibt es nicht mehr.</p>
      </>
    );
  return <EvaluationView key={id} saved={saved} />;
}

function EvaluationView({ saved }: { saved?: Evaluation }) {
  const h = useHousehold();
  const today = useToday();
  const act = useAct();
  const navigate = useNavigate();
  const [tags, setTags] = useState<string[]>(saved?.tags ?? []);
  const [text, setText] = useState('');
  const [all, setAll] = useState(saved?.all ?? false);
  const [period, setPeriod] = useState<EvaluationPeriod>(saved?.period ?? { kind: 'month' });
  // A saved one opens with its result; what it counts is shown when changing it.
  const [editing, setEditing] = useState(!saved);
  const [showAll, setShowAll] = useState(false);
  const [naming, setNaming] = useState(false);

  const periodOk = period.kind !== 'range' || (isValidIsoDate(period.from) && isValidIsoDate(period.to));
  const result = useMemo(() => (tags.length && periodOk ? evaluate(h, { tags, all, period }, today) : null), [h, tags, all, period, periodOk, today]);
  const changed = saved ? saved.tags.join('\n') !== tags.join('\n') || !!saved.all !== (all && tags.length > 1) || !samePeriod(saved.period, period) : true;
  const years = result ? new Set(result.months.map((m) => m.month.slice(0, 4))).size > 1 : false;
  const max = result ? Math.max(1, ...result.months.map((m) => m.spent)) : 1;
  const entries = result ? (showAll ? result.entries : result.entries.slice(0, FIRST_ENTRIES)) : [];
  const suggestions = text.trim()
    ? tagUses(h).map((u) => u.tag).filter((t) => !tags.includes(t) && t.toLocaleLowerCase('de').includes(text.trim().toLocaleLowerCase('de'))).slice(0, 6)
    : tagUses(h).map((u) => u.tag).filter((t) => !tags.includes(t)).slice(0, 6);

  const choosePeriod = (kind: PeriodKind) =>
    setPeriod(kind === 'range' ? { kind, from: period.kind === 'range' ? period.from : firstDay(monthOf(today)), to: period.kind === 'range' ? period.to : today } : { kind });
  const what = (all && tags.length > 1 ? tags.join(' und ') : tags.join(' · ')) || 'Noch kein Tag';

  return (
    <>
      <PageHead title={saved?.name ?? 'Neue Auswertung'} back={{ to: '/mehr/auswertungen', label: 'Auswertungen' }} />

      {editing ? (
        <section className="card eval-setup" aria-label="Was gezählt wird">
          <div className="field">
            <label htmlFor="eval-tags">Tags</label>
            <TagField id="eval-tags" label="Tags" placeholder="Tag wählen, etwa Aldi" tags={tags} text={text} suggestions={suggestions} onTags={setTags} onText={setText} />
          </div>
          {tags.length > 1 && (
            <div className="field">
              <Seg
                label="Welche Einträge zählen"
                value={all ? 'all' : 'any'}
                options={[
                  { value: 'any', label: 'Einer der Tags' },
                  { value: 'all', label: 'Alle Tags' },
                ]}
                onChange={(v) => setAll(v === 'all')}
                full
                compact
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
        </section>
      ) : (
        <div className="eval-summary">
          <span className="eval-summary-text">
            {what} · {periodLabel(period)}
          </span>
          <button type="button" className="btn small" onClick={() => setEditing(true)}>
            Ändern
          </button>
        </div>
      )}

      {result && (
        <>
          <section className="card eval-result" aria-label="Ergebnis">
            <div className="label-caps">{periodText(period, today)}</div>
            <div className="big-sum">{formatEuro(result.total)}</div>
            <p className="eval-line">
              {result.entries.length === 1 ? '1 Eintrag' : `${result.entries.length} Einträge`}
              {result.months.length > 1 ? ` · im Schnitt ${formatEuro(result.perMonth)} je Monat` : ''}
            </p>
            {result.months.length > 1 && (
              <div className={`eval-bars${years ? ' hbar-years' : ''}`} role="group" aria-label="Verlauf über die Monate">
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
              </div>
            )}
          </section>

          <h2>Einträge</h2>
          <section className="list" aria-label="Einträge der Auswertung">
            {result.entries.length === 0 && <p className="list-empty">In diesem Zeitraum hat kein Eintrag {tags.length > 1 ? 'diese Tags' : 'diesen Tag'}.</p>}
            {entries.map((b) => (
              <BookingRow key={b.id} h={h} b={b} withDay="date" />
            ))}
          </section>
          {!showAll && result.entries.length > FIRST_ENTRIES && (
            <button type="button" className="btn link" onClick={() => setShowAll(true)}>
              Alle {result.entries.length} Einträge zeigen
            </button>
          )}
        </>
      )}
      {!result && <p className="hint">{tags.length ? 'Wähle zwei gültige Tage.' : 'Wähle einen oder mehrere Tags.'}</p>}

      {result && changed && (
        <button type="button" className="btn primary wide" style={{ marginTop: 20 }} onClick={() => setNaming(true)}>
          {saved ? 'Änderungen speichern' : 'Auswertung speichern'}
        </button>
      )}
      {saved && (
        <button
          type="button"
          className="btn link"
          onClick={async () => {
            if (!ask(`Die Auswertung „${saved.name}“ löschen? Die Einträge und ihre Tags bleiben.`)) return;
            if (await act((x) => deleteEvaluation(x, saved.id), 'Gelöscht')) void navigate('/mehr/auswertungen', { replace: true });
          }}
        >
          Auswertung löschen
        </button>
      )}

      {naming && (
        <NameSheet
          initial={saved?.name ?? evaluationName(tags, all)}
          editing={!!saved}
          onClose={() => setNaming(false)}
          onSave={async (name) => {
            let newId = saved?.id;
            const ok = await act((x) => {
              const next = saveEvaluation(x, { id: saved?.id, name, tags, all, period });
              newId = next.settings.evaluations!.find((e) => e.name === name.replace(/\s+/g, ' ').trim())!.id;
              return next;
            }, 'Gespeichert');
            if (!ok) return;
            setNaming(false);
            setEditing(false);
            if (newId && newId !== saved?.id) void navigate(`/mehr/auswertungen/${newId}`, { replace: true });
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
