import { Link } from 'react-router';
import { formatEuroShort, type Cents } from '../../domain/money';

/**
 * A running pot as a tile: what is still in it fills it from below, so it
 * empties as money is spent. Over the plan it is empty and says by how much,
 * in plain type (no red).
 */
export function PotTile({ to, name, rest, budget, span = 1 }: { to: string; name: string; rest: Cents; budget: Cents; span?: number }) {
  const over = rest < 0;
  const level = budget > 0 ? Math.max(0, Math.min(1, rest / budget)) : 0;
  return (
    <Link to={to} className="pot-tile" style={span > 1 ? { gridColumn: `span ${span}` } : undefined}>
      {level > 0 && <span className="pot-tile-fill" style={{ height: `${Math.round(level * 1000) / 10}%` }} aria-hidden="true" />}
      <span className="pot-tile-text">
        <span className="pot-tile-name">{name}</span>
        <span>
          <span className="pot-tile-rest">{formatEuroShort(over ? 0 : rest)}</span>
          <span className="pot-tile-budget">{over ? `${formatEuroShort(-rest)} über dem Plan` : `von ${formatEuroShort(budget)}`}</span>
        </span>
      </span>
    </Link>
  );
}
