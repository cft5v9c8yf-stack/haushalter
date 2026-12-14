import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';

/** A dialog or a menu is open: it takes Escape and the keys for itself. */
function somethingOpen(): boolean {
  return document.querySelector('[role="dialog"], [role="menu"]') !== null;
}

/** Writing in a field: the letters belong to the text. */
function inField(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/**
 * With a keyboard on the iPad (0.16.0): ⌘N or N opens "Eintragen". Safari may keep
 * ⌘N for a new window; N alone always works when no field is being written in.
 */
export function useNewEntryKey(): void {
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'n' || e.altKey || e.shiftKey || somethingOpen()) return;
      const command = e.metaKey || e.ctrlKey;
      if (!command && inField(e.target)) return;
      e.preventDefault();
      void navigate('/eintragen');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navigate]);
}

/** Escape closes the window, unless a dialog or a menu inside it is open. */
export function useEscape(close: () => void): void {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || somethingOpen()) return;
      latest.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
