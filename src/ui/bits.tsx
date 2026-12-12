import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { formatEuro, parseEuro, toInputValue, type Cents } from '../domain/money';
import { Icon } from './Icons';
import { useVisibleArea } from '../app/useVisibleArea';
import type { Verse as VerseText } from '../content/verses';

/** A Bible word: italic, a line on the left, the reference in gold beneath (wortgetreu Luther 1912). */
export function Verse({ verse }: { verse: VerseText }) {
  return (
    <figure className="verse">
      <blockquote>{verse.text}</blockquote>
      <figcaption>
        <span className="bible-ref">{verse.ref}</span>
      </figcaption>
    </figure>
  );
}

/** What is left as a bar: gold on light grey. Full when nothing is spent; empty when nothing is left. */
export function Bar({ value, max }: { value: Cents; max: Cents }) {
  const pct = max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="bar" aria-hidden="true">
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Euro({ cents, sign }: { cents: Cents; sign?: boolean }) {
  return <span className="num">{formatEuro(cents, { sign })}</span>;
}

/** A switch between a few options: a capsule, the chosen part filled with gold. */
export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
  full,
  compact,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  full?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`seg${full ? ' full' : ''}${compact ? ' compact' : ''}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * A field for an amount in euros. Typed freely ("12,5"); read on every change.
 * `onCents` gets the cents, or null while the text is no amount.
 */
export function AmountField({
  label,
  cents,
  onCents,
  big,
  autoFocus,
  allowNegative,
  hint,
  id: givenId,
  hideLabel,
  narrow,
  emptyIsZero,
  missing,
}: {
  label: string;
  cents: Cents | null;
  onCents: (c: Cents | null) => void;
  big?: boolean;
  autoFocus?: boolean;
  allowNegative?: boolean;
  hint?: ReactNode;
  id?: string;
  hideLabel?: boolean;
  narrow?: boolean;
  /** The caller keeps 0 for an empty field: don't write "0,00" back while it is being cleared. */
  emptyIsZero?: boolean;
  /** Marks the field as still needed (after "Weiter" was pressed too early). */
  missing?: boolean;
}) {
  const autoId = useId();
  const id = givenId ?? autoId;
  const [text, setText] = useState(cents === null ? '' : toInputValue(cents));
  const last = useRef<Cents | null>(cents);
  // Follow changes from outside (e.g. "Durchschnitt übernehmen"), not our own typing.
  useEffect(() => {
    const mine = last.current === null && emptyIsZero ? 0 : last.current;
    if (cents !== mine) {
      last.current = cents;
      setText(cents === null ? '' : toInputValue(cents));
    }
  }, [cents, emptyIsZero]);
  const invalid = text.trim() !== '' && parseEuro(text, { allowNegative }) === null;
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : undefined}>
        {label}
      </label>
      <input
        id={id}
        className={`input amount-input${big ? ' big' : ''}${narrow ? ' narrow' : ''}`}
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="done"
        autoFocus={autoFocus}
        value={text}
        placeholder="0,00"
        aria-invalid={invalid || missing || undefined}
        onChange={(e) => {
          setText(e.target.value);
          const c = parseEuro(e.target.value, { allowNegative });
          last.current = c;
          onCents(c);
        }}
        onBlur={() => {
          const c = parseEuro(text, { allowNegative });
          if (c !== null) setText(toInputValue(c));
        }}
      />
      {invalid && <p className="field-error">Das ist kein Betrag. Schreib ihn so: 23,80</p>}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

/** A sheet from below, for a short form (change a goal, put money aside). */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  const backdrop = useRef<HTMLDivElement>(null);
  useVisibleArea(backdrop);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div ref={backdrop} className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">
            <Icon name="close" plain />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** A note in grey: a hint, never a reproach. */
export function Note({ children }: { children: ReactNode }) {
  return (
    <div className="note-box">
      <Icon name="info" size={18} />
      <div>{children}</div>
    </div>
  );
}
