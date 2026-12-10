/** The day of the month a fixed cost is debited. */
export function DaySelect({ id, value, onChange, label = 'Tag im Monat' }: { id: string; value: number; onChange: (d: number) => void; label?: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {Array.from({ length: 31 }, (_, i) => (
          <option key={i + 1} value={i + 1}>
            {i + 1}.
          </option>
        ))}
      </select>
    </div>
  );
}

export function MonthOfYearSelect({ id, value, onChange, label = 'Monat' }: { id: string; value: number; onChange: (m: number) => void; label?: string }) {
  const names = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {names.map((n, i) => (
          <option key={n} value={i + 1}>
            {n}
          </option>
        ))}
      </select>
    </div>
  );
}
