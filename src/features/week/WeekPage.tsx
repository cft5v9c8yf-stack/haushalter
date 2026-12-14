import { Link, useSearchParams } from 'react-router';
import { useToday } from '../../app/useToday';
import { useWide } from '../../app/useWide';
import { useHousehold } from '../../data/StoreContext';
import { VERSES } from '../../content/verses';
import { addDays, daysLeftInMonth, formatDayMonth, isoWeek, isValidIsoDate, monthName, monthOf, parseIsoDate, weekdayShort, weekRange } from '../../domain/dates';
import { accountLabel, activeAccounts, bufferPot, newestFirst, openMonth, perWeek, potOutflow, potRest, potsOfMonth } from '../../domain/ledger';
import type { Booking, Household } from '../../domain/model';
import { formatEuro, formatEuroShort } from '../../domain/money';
import { bookingLabel, isSetupBooking } from '../../domain/tags';
import { Verse } from '../../ui/bits';
import { Icon } from '../../ui/Icons';
import { PageHead } from '../../ui/PageHeader';

/** "7. bis 13. Dezember", across months "28. Dezember bis 3. Januar". */
export function weekSpan(start: string, end: string): string {
  if (monthOf(start) === monthOf(end)) return `${parseIsoDate(start).getDate()}. bis ${formatDayMonth(end)}`;
  return `${formatDayMonth(start)} bis ${formatDayMonth(end)}`;
}

/** "bar", "Konto", or with several accounts the account's name. */
function till(h: Household, b: Booking): string {
  return b.till === 'cash' ? 'bar' : accountLabel(h, b.accountId);
}

/** What a booking is, in a few words: its tags or note, or its pot, or its kind. */
export function bookingTitle(h: Household, b: Booking): string {
  const label = bookingLabel(b);
  if (label) return label;
  if (b.giving) return 'Spende';
  if (b.kind === 'income') return 'Einnahme';
  if (b.kind === 'refund') return 'Erstattung';
  if (b.kind === 'withdrawal') return 'Abgehoben';
  if (b.kind === 'transfer') return 'Umgebucht';
  return h.pots.find((p) => p.id === b.potId)?.name ?? 'Ausgabe';
}

export function bookingMeta(h: Household, b: Booking, withDay: 'weekday' | 'date' = 'weekday'): string {
  const day = withDay === 'weekday' ? weekdayShort(b.date) : formatDayMonth(b.date);
  const parts = [day];
  if (b.kind === 'withdrawal')
    parts.push(activeAccounts(h, true).length > 1 ? `von ${accountLabel(h, b.accountId)} zum Bargeld` : 'vom Konto zum Bargeld');
  else if (b.kind === 'transfer') parts.push(`von ${accountLabel(h, b.accountId)} auf ${accountLabel(h, b.toAccountId)}`);
  else if (b.giving) parts.push('gegeben', till(h, b));
  else if (b.fixedCostId) parts.push('feste Kosten', till(h, b));
  else if (b.adjustment) parts.push('Ausgleich', till(h, b));
  else if (b.kind === 'income') parts.push('Einnahme', till(h, b));
  else if (b.kind === 'refund') {
    const pot = h.pots.find((p) => p.id === b.potId);
    parts.push(bookingLabel(b) && pot ? `Erstattung in ${pot.name}` : 'Erstattung', till(h, b));
  }
  else {
    const pot = h.pots.find((p) => p.id === b.potId);
    if (pot && bookingLabel(b)) parts.push(pot.name);
    parts.push(till(h, b));
  }
  return parts.join(' · ');
}

export function bookingAmount(b: Booking): string {
  if (b.kind === 'income' || b.kind === 'refund') return formatEuro(b.amount, { sign: true });
  return formatEuro(b.amount);
}

/** Entered by hand in the open month: such an entry can be opened and changed. */
function isEditable(h: Household, b: Booking): boolean {
  return !b.fixedCostId && !b.giving && !b.adjustment && openMonth(h)?.id === b.month;
}

export function BookingRow({ h, b, withDay }: { h: Household; b: Booking; withDay?: 'weekday' | 'date' }) {
  const editable = isEditable(h, b);
  const inner = (
    <>
      <span className="list-main">
        <span className="list-title one-line">{bookingTitle(h, b)}</span>
        <span className="list-meta one-line">{bookingMeta(h, b, withDay)}</span>
      </span>
      <span className="list-end num">{bookingAmount(b)}</span>
    </>
  );
  return editable ? (
    <Link to={`/eintrag/${b.id}`} className="list-row">
      {inner}
    </Link>
  ) : (
    <div className="list-row">{inner}</div>
  );
}

/** On a wide screen the week as a calendar: seven days side by side (0.16.0). */
function WeekCalendar({ h, start, today, items }: { h: Household; start: string; today: string; items: Booking[] }) {
  return (
    <section className="week-cal" aria-label="Einträge der Woche">
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const d = addDays(start, i);
        const list = items.filter((b) => b.date === d);
        const spent = list.filter((b) => b.potId && !b.adjustment).reduce((a, b) => a + potOutflow(b), 0);
        return (
          <div key={d} className={d === today ? 'week-day is-today' : 'week-day'}>
            <h3 className="week-day-head">
              {weekdayShort(d)} <span className="num">{parseIsoDate(d).getDate()}.</span>
            </h3>
            {list.map((b) => {
              const inner = (
                <>
                  <span className="week-entry-title">{bookingTitle(h, b)}</span>
                  <span className="week-entry-amount num">{bookingAmount(b)}</span>
                </>
              );
              return isEditable(h, b) ? (
                <Link key={b.id} to={`/eintrag/${b.id}`} className="week-entry" title={bookingMeta(h, b)}>
                  {inner}
                </Link>
              ) : (
                <div key={b.id} className="week-entry" title={bookingMeta(h, b)}>
                  {inner}
                </div>
              );
            })}
            {spent > 0 && <div className="week-day-sum num">{formatEuro(spent)}</div>}
          </div>
        );
      })}
    </section>
  );
}

export function WeekPage() {
  const h = useHousehold();
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const asked = params.get('tag');
  const day = asked && isValidIsoDate(asked) ? asked : today;
  const { start, end } = weekRange(day);
  const isThisWeek = start === weekRange(today).start;
  const month = openMonth(h);
  const buffer = bufferPot(h);
  // What the setup booked as spent before it belongs to the whole month, not to the week of the setup (0.15.4).
  const items = h.bookings.filter((b) => b.date >= start && b.date <= end && !isSetupBooking(b)).sort(newestFirst);
  const spent = items.filter((b) => b.potId && !b.adjustment).reduce((a, b) => a + potOutflow(b), 0);
  const inMonth = month && monthOf(today) === month.id;
  const rows = month ? potsOfMonth(h, month).filter((p) => !p.buffer && !p.archived) : [];
  const days = daysLeftInMonth(today);
  const wide = useWide();

  return (
    <>
      <PageHead line={`KW ${isoWeek(start)} · ${weekSpan(start, end)}`} />
      <Verse verse={VERSES.steward} />

      {isThisWeek && month && (
        <>
          <h2>Für die Wochenplanung</h2>
          <section className="card">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Topf</th>
                  <th scope="col">Noch da</th>
                  {inMonth && <th scope="col">Pro Woche</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const rest = potRest(h, month, p.id);
                  return (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td className={rest < 0 ? 'over' : undefined}>{rest >= 0 ? formatEuroShort(rest) : `${formatEuroShort(-rest)} über dem Plan`}</td>
                      {inMonth && <td>{rest > 0 ? `≈ ${formatEuroShort(perWeek(rest, today))}` : '–'}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="footnote">
              {inMonth
                ? `Noch ${days} ${days === 1 ? 'Tag' : 'Tage'} bis zum Abschluss.`
                : today < month.id
                  ? `Der ${monthName(month.id)} beginnt am 1. ${monthName(month.id)}.`
                  : `Der ${monthName(month.id)} ist zu Ende; schließe ihn unter „Monat“ ab.`}
              {buffer && month && ` ${buffer.name} bleibt Reserve: ${formatEuroShort(Math.max(0, potRest(h, month, buffer.id)))}.`}
            </p>
          </section>
        </>
      )}

      <div className="section-head">
        <h2>{isThisWeek ? 'Diese Woche' : 'In dieser Woche'}</h2>
        <span className="sum">{formatEuro(spent)}</span>
      </div>
      {wide ? (
        <WeekCalendar h={h} start={start} today={today} items={[...items].reverse()} />
      ) : (
        <section className="list" aria-label="Einträge der Woche">
          {items.length === 0 && <p className="list-empty">In dieser Woche ist nichts eingetragen.</p>}
          {items.map((b) => (
            <BookingRow key={b.id} h={h} b={b} />
          ))}
        </section>
      )}
      <p className="footnote">
        Die Summe zählt die Ausgaben aus den Töpfen; feste Kosten, Spende und Abheben stehen nur {wide ? 'bei ihrem Tag' : 'in der Liste'}.
      </p>

      <div className="button-row">
        <button type="button" className="btn" onClick={() => setParams({ tag: addDays(start, -7) })}>
          <Icon name="chevronLeft" plain /> Woche davor
        </button>
        {!isThisWeek && (
          <button type="button" className="btn" onClick={() => setParams(start < weekRange(today).start ? { tag: addDays(start, 7) } : {})}>
            Woche danach <Icon name="chevronRight" plain />
          </button>
        )}
      </div>
    </>
  );
}
