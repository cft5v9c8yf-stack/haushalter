import { useParams, useSearchParams } from 'react-router';
import { useToday } from '../../app/useToday';
import { useHousehold } from '../../data/StoreContext';
import { cashBook, cashMonths, type CashTill } from '../../domain/cashbook';
import { addMonths, formatDayMonth, lastDay, monthName, monthParts, type IsoDate, type MonthId } from '../../domain/dates';
import { accountLabel } from '../../domain/ledger';
import { formatEuro, type Cents } from '../../domain/money';
import { Icon } from '../../ui/Icons';
import { PageHead } from '../../ui/PageHeader';

/** The wallet in the address: /mehr/kontostand/bargeld. */
export const WALLET_PARAM = 'bargeld';

/** "1.234,56" – the euro sign stands once, in the head of the table. */
const amount = (c: Cents) => (c === 0 ? '' : formatEuro(c).replace(/\s€$/, ''));
/** "05.12." */
const shortDate = (d: IsoDate) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;

/**
 * The cash book of one account or the wallet, laid out like the paper one:
 * number, date, what it was, money in (Haben), money out (Soll), and the
 * balance after each line. Opening balance first, closing balance last; month by month.
 * The first month starts on the day the book opened, with the balance entered then.
 */
export function CashBookPage() {
  const h = useHousehold();
  const today = useToday();
  const { till: param = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const till: CashTill = param === WALLET_PARAM ? 'wallet' : { accountId: param };
  const known = till === 'wallet' || h.accounts.some((a) => a.id === till.accountId);
  const name = till === 'wallet' ? 'Bargeld' : accountLabel(h, till.accountId);
  const { first, last } = cashMonths(h, till, today);
  const asked = params.get('monat') as MonthId | null;
  const month: MonthId = asked && asked >= first && asked <= last ? asked : last;
  const running = month === last;
  const back = { to: '/mehr/kontostand', label: 'Kontostand' };

  if (!known)
    return (
      <>
        <PageHead title="Kassenbuch" back={back} />
        <p className="list-empty">Dieses Konto gibt es nicht mehr.</p>
      </>
    );

  const book = cashBook(h, till, month);
  const go = (m: MonthId) => setParams(m === last ? {} : { monat: m }, { replace: true });
  const label = `${monthName(month)} ${monthParts(month)[0]}`;
  const end = running ? today : lastDay(month);
  const where = till === 'wallet' ? 'beim Bargeld' : name === 'Konto' ? 'auf dem Konto' : `auf „${name}“`;
  const since = book.openingKind === 'month' ? `Im ${monthName(month)}` : `Seit dem ${formatDayMonth(book.openingDate)}`;
  const openingNote =
    book.openingKind === 'setup'
      ? 'Anfangsbestand bei der Einrichtung'
      : book.openingKind === 'account'
        ? 'Anfangsbestand, Konto angelegt'
        : `Vortrag aus dem ${monthName(addMonths(month, -1))}`;

  return (
    <>
      <PageHead title="Kassenbuch" line={name} back={back} />
      <div className="cashbook-month">
        <button type="button" className="icon-btn" aria-label="Monat davor" disabled={month <= first} onClick={() => go(addMonths(month, -1))}>
          <Icon name="chevronLeft" plain />
        </button>
        <h2 aria-live="polite">{label}</h2>
        <button type="button" className="icon-btn" aria-label="Monat danach" disabled={running} onClick={() => go(addMonths(month, 1))}>
          <Icon name="chevronRight" plain />
        </button>
      </div>

      <div className="cashbook-sheet">
        <table className="cashbook">
          <caption className="visually-hidden">
            Kassenbuch {name}, {label}, Beträge in Euro
          </caption>
          <thead>
            <tr>
              <th scope="col" className="nr">Nr</th>
              <th scope="col">Datum</th>
              <th scope="col">Beschreibung</th>
              <th scope="col" className="amt" title="Einnahmen">
                Haben
              </th>
              <th scope="col" className="amt" title="Ausgaben">
                Soll
              </th>
              <th scope="col" className="amt">
                Saldo
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="edge">
              <td className="nr">1</td>
              <td>{shortDate(book.openingDate)}</td>
              <td className="what">
                Saldo
                <small>{openingNote}</small>
              </td>
              <td className="amt" />
              <td className="amt" />
              <td className="amt">{formatEuro(book.opening).replace(/\s€$/, '')}</td>
            </tr>
            {book.rows.map((r, i) => (
              <tr key={r.booking.id}>
                <td className="nr">{i + 2}</td>
                <td>{shortDate(r.date)}</td>
                <td className="what">
                  {r.text}
                  {r.detail && <small>{r.detail}</small>}
                </td>
                <td className="amt">{amount(r.in)}</td>
                <td className="amt">{amount(r.out)}</td>
                <td className="amt">{formatEuro(r.balance).replace(/\s€$/, '')}</td>
              </tr>
            ))}
            <tr className="edge">
              <td className="nr">{book.rows.length + 2}</td>
              <td>{shortDate(end)}</td>
              <td className="what">{running ? 'Stand heute' : `Endsaldo ${monthName(month)}`}</td>
              <td className="amt" />
              <td className="amt" />
              <td className="amt">{formatEuro(book.closing).replace(/\s€$/, '')}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="footnote">
        {book.rows.length === 0
          ? `${since} ist ${where} nichts ein- oder ausgegangen.`
          : `${since} kamen ${formatEuro(book.totalIn)} hinzu, ${formatEuro(book.totalOut)} gingen ab; Abheben und Umbuchen sind mitgezählt.`}
      </p>
    </>
  );
}
