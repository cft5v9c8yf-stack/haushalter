import { useEffect, useState } from 'react';
import { toIsoDate, type IsoDate } from '../domain/dates';

/** Today's date; changes at midnight and when the app comes back to the front. */
export function useToday(): IsoDate {
  const [today, setToday] = useState(() => toIsoDate(new Date()));
  useEffect(() => {
    const check = () => setToday(toIsoDate(new Date()));
    const timer = window.setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}

/** The moment of a change, for createdAt. */
export const nowIso = () => new Date().toISOString();
