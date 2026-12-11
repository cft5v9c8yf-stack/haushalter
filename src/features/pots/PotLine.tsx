import { formatEuroShort, type Cents } from '../../domain/money';
import { Bar } from '../../ui/bits';

/**
 * A pot in one line: name, "288 € von 900 €", the bar of what is left.
 * Over the plan: "160 € ausgegeben von 150 €", beneath it in grey what went over.
 */
export function PotLine({ name, rest, budget, note }: { name: string; rest: Cents; budget: Cents; note?: string }) {
  const over = rest < 0;
  return (
    <div className="pot-line">
      <div className="pot-line-head">
        <span className="pot-line-name">{name}</span>
        {over ? (
          <span className="pot-line-amount">
            <b>{formatEuroShort(budget - rest)}</b> ausgegeben von {formatEuroShort(budget)}
          </span>
        ) : (
          <span className="pot-line-amount">
            <b>{formatEuroShort(rest)}</b> von {formatEuroShort(budget)}
          </span>
        )}
      </div>
      <Bar value={rest} max={budget} />
      {over && <div className="pot-line-note over">{formatEuroShort(-rest)} über dem Plan</div>}
      {note && <div className="pot-line-note">{note}</div>}
    </div>
  );
}
