import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router';
import { useAct } from '../../app/useAct';
import { useHousehold } from '../../data/StoreContext';
import { reorderPots, setPotTile } from '../../domain/actions';
import { monthLong } from '../../domain/dates';
import { monthlyPots, potBudget, potRest, savingsBalance } from '../../domain/ledger';
import type { Month, Pot } from '../../domain/model';
import { Icon } from '../../ui/Icons';
import { GoalTile, PotTile, goalLevel } from '../pots/PotTile';
import { tileColumns, tileSpans } from '../pots/tiles';

/** One id moved to the place of another. */
function moveTo(ids: readonly string[], id: string, over: string): string[] {
  const next = ids.filter((x) => x !== id);
  next.splice(ids.indexOf(over), 0, id);
  return next;
}

/** What is not pinned, in words: "Ein weiterer Topf", "3 weitere Töpfe und Ziele". */
function unpinnedText(unpinned: readonly Pot[], nonePinned: boolean): string {
  if (nonePinned) return 'Nichts ist an „Heute“ angeheftet. Unter „Alle Töpfe“ steht alles.';
  const goals = unpinned.filter((p) => p.kind === 'goal').length;
  const n = unpinned.length;
  if (n === 1) return goals ? 'Ein weiteres Sparziel steht unter „Alle Töpfe“.' : 'Ein weiterer Topf steht unter „Alle Töpfe“.';
  const what = goals === n ? 'Sparziele' : goals === 0 ? 'Töpfe' : 'Töpfe und Ziele';
  return `${n} weitere ${what} stehen unter „Alle Töpfe“.`;
}

/**
 * The pots on Heute as tiles, and the savings goals among them. With the arrange button in the corner the
 * tiles are moved by dragging (or with the arrow keys), set wide or narrow,
 * and taken off Heute; pots not pinned can be pinned again below.
 */
export function PotTiles({ month, pots }: { month: Month; pots: Pot[] }) {
  const h = useHousehold();
  const act = useAct();
  const [arranging, setArranging] = useState(false);
  // While dragging: the order as it is being arranged, not yet saved.
  const [order, setOrder] = useState<string[] | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const drag = useRef<{ id: string; last?: string; order: string[] } | null>(null);

  const pinned = pots.filter((p) => !p.unpinned);
  const unpinned = pots.filter((p) => p.unpinned);
  const shown = order ? order.map((id) => pinned.find((p) => p.id === id)).filter((p): p is Pot => !!p) : pinned;
  const columns = tileColumns(shown.length);
  const spans = tileSpans(
    shown.map((p) => !!p.wide),
    columns,
  );
  const hasGoals = pots.some((p) => p.kind === 'goal');
  const noPots = monthlyPots(h).length === 0 && !hasGoals;

  const save = async (ids: string[]) => {
    if (ids.join() !== pinned.map((p) => p.id).join()) await act((x) => reorderPots(x, ids));
    setOrder(null);
  };

  const down = (e: PointerEvent<HTMLButtonElement>, id: string) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id, order: pinned.map((p) => p.id) };
    setOrder(drag.current.order);
    setDragging(id);
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-tile]')?.getAttribute('data-tile');
    if (!over || over === d.id) {
      d.last = undefined;
      return;
    }
    // Once per tile entered, so tiles of different width do not swap back and forth.
    if (over === d.last) return;
    d.last = over;
    d.order = moveTo(d.order, d.id, over);
    setOrder(d.order);
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    setDragging(null);
    if (d) void save(d.order);
  };
  const cancel = () => {
    drag.current = null;
    setDragging(null);
    setOrder(null);
  };
  const key = (e: KeyboardEvent<HTMLButtonElement>, id: string) => {
    const ids = pinned.map((p) => p.id);
    const i = ids.indexOf(id);
    const to = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? i + 1 : -2;
    if (to === -2) return;
    e.preventDefault();
    if (to < 0 || to >= ids.length) return;
    void save(moveTo(ids, id, ids[to]!));
  };

  return (
    <section className={arranging ? 'card is-arranging' : 'card'} aria-labelledby="pots-today">
      <div className="card-head">
        <h2 id="pots-today">{hasGoals ? 'Töpfe und Ziele' : 'Töpfe'}</h2>
        {arranging ? (
          <button type="button" className="text-link link-like" onClick={() => setArranging(false)}>
            Anordnen beenden
          </button>
        ) : (
          <span className="card-head-actions">
            <Link to="/toepfe">Alle Töpfe</Link>
            {!noPots && (
              <button type="button" className="icon-btn" aria-label="Kacheln anordnen" onClick={() => setArranging(true)}>
                <Icon name="arrange" plain />
              </button>
            )}
          </span>
        )}
      </div>
      {noPots ? (
        <p className="list-empty">Noch kein Topf angelegt.</p>
      ) : (
        <>
          {arranging && (
            <p className="field-hint" id="arrange-hint">
              Zieh eine Kachel an ihren Platz. Daneben stellst du sie breit oder schmal oder löst sie von „Heute“.
            </p>
          )}
          {shown.length > 0 && (
            <div className={columns === 3 ? 'pot-tiles many' : 'pot-tiles'}>
              {shown.map((p, i) => {
                const span = spans[i]!;
                const goal = p.kind === 'goal';
                const rest = goal ? savingsBalance(h, p.id) : potRest(h, month, p.id);
                const budget = goal ? (p.target ?? 0) : potBudget(month, p.id);
                if (!arranging && goal)
                  return (
                    <GoalTile
                      key={p.id}
                      to={`/toepfe/${p.id}`}
                      name={p.name}
                      saved={rest}
                      target={p.target}
                      until={p.targetMonth && p.targetMonth >= month.id ? monthLong(p.targetMonth) : undefined}
                      span={span}
                    />
                  );
                if (!arranging) return <PotTile key={p.id} to={`/toepfe/${p.id}`} name={p.name} rest={rest} budget={budget} span={span} />;
                const level = goal ? goalLevel(rest, p.target) : budget > 0 ? Math.max(0, Math.min(1, rest / budget)) : 0;
                return (
                  <div key={p.id} className="pot-tile-slot" data-tile={p.id} style={span > 1 ? { gridColumn: `span ${span}` } : undefined}>
                    <button
                      type="button"
                      className={`pot-tile is-arranged${goal ? ' is-goal' : ''}${dragging === p.id ? ' is-dragging' : ''}`}
                      aria-label={`${p.name} verschieben`}
                      aria-describedby="arrange-hint"
                      onPointerDown={(e) => down(e, p.id)}
                      onPointerMove={move}
                      onPointerUp={up}
                      onPointerCancel={cancel}
                      onKeyDown={(e) => key(e, p.id)}
                    >
                      {level > 0 && (
                        <span
                          className={goal ? 'pot-tile-fill is-across' : 'pot-tile-fill'}
                          style={goal ? { width: `${Math.round(level * 1000) / 10}%` } : { height: `${Math.round(level * 1000) / 10}%` }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="pot-tile-text">
                        <span className="pot-tile-name">{p.name}</span>
                      </span>
                    </button>
                    <span className="pot-tile-tools">
                      <button
                        type="button"
                        aria-label={p.wide ? `${p.name} schmal stellen` : `${p.name} breit stellen`}
                        onClick={() => void act((x) => setPotTile(x, p.id, { pinned: true, wide: !p.wide }))}
                      >
                        <Icon name={p.wide ? 'narrow' : 'widen'} size={20} plain />
                        <span className="tool-label" aria-hidden="true">
                          {p.wide ? 'Schmal' : 'Breit'}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`${p.name} von „Heute“ lösen`}
                        onClick={() => void act((x) => setPotTile(x, p.id, { pinned: false, wide: !!p.wide }))}
                      >
                        <Icon name="unpin" size={20} plain />
                        <span className="tool-label" aria-hidden="true">
                          Lösen
                        </span>
                      </button>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          {arranging && unpinned.length > 0 && (
            <div className="field">
              <span className="field-label" id="unpinned-label">
                Nicht angeheftet
              </span>
              <div className="choice-grid" role="group" aria-labelledby="unpinned-label">
                {unpinned.map((p) => (
                  <button key={p.id} type="button" onClick={() => void act((x) => setPotTile(x, p.id, { pinned: true, wide: !!p.wide }))}>
                    <Icon name="plus" size={16} plain /> {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!arranging && unpinned.length > 0 && (
            <p className="list-empty">{unpinnedText(unpinned, pinned.length === 0)}</p>
          )}
        </>
      )}
    </section>
  );
}
