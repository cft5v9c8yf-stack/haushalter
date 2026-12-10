import { addMonths, monthName, monthParts, type MonthId } from '../domain/dates';

/** A month and a year in two selects (more reliable on the iPhone than a month field). */
export function MonthSelect({
  label,
  value,
  onChange,
  from,
  years = 8,
  optional,
}: {
  label: string;
  value: MonthId | '';
  onChange: (m: MonthId | '') => void;
  /** The first month that can be chosen. */
  from: MonthId;
  years?: number;
  optional?: boolean;
}) {
  const [fy] = monthParts(from);
  const [y, m] = value ? monthParts(value) : [0, 0];
  const yearOptions = Array.from({ length: years }, (_, i) => fy + i);
  const set = (year: number, month: number) => {
    if (!year || !month) return onChange('');
    const id = `${year}-${String(month).padStart(2, '0')}`;
    onChange(id < from ? from : id);
  };
  return (
    <fieldset className="field" style={{ border: 0, padding: 0, margin: '12px 0 0' }}>
      <legend className="field-label">{label}</legend>
      <div className="two-col">
        <select className="input" aria-label={`${label}: Monat`} value={m || ''} onChange={(e) => set(y || fy, Number(e.target.value))}>
          {optional && <option value="">ohne</option>}
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {monthName(i + 1)}
            </option>
          ))}
        </select>
        <select className="input" aria-label={`${label}: Jahr`} value={y || ''} onChange={(e) => set(Number(e.target.value), m || monthParts(addMonths(from, 0))[1])}>
          {optional && <option value="">ohne</option>}
          {yearOptions.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}
