import { useEffect, useState } from 'react';
import { Sheet } from '../ui/bits';

/**
 * Asks before something that cannot be undone, in a sheet of the app (not the
 * browser's dialog, which shows the web address above it on the iPhone and
 * cannot open in the preview's frame). `yes` names what happens: "Alles löschen".
 */
interface Question {
  text: string;
  yes: string;
  resolve: (ok: boolean) => void;
}

let show: ((q: Question) => void) | null = null;

export function ask(text: string, yes: string): Promise<boolean> {
  if (!show) return Promise.resolve(window.confirm(text));
  const open = show;
  return new Promise((resolve) => open({ text, yes, resolve }));
}

/** Shows the questions of `ask`; mounted once, with the toasts. */
export function AskHost() {
  const [q, setQ] = useState<Question | null>(null);
  useEffect(() => {
    const own = (next: Question) =>
      setQ((current) => {
        current?.resolve(false);
        return next;
      });
    show = own;
    return () => {
      if (show === own) show = null;
    };
  }, []);
  if (!q) return null;
  const answer = (ok: boolean) => {
    q.resolve(ok);
    setQ(null);
  };
  // The question is the title; what follows it, a sentence below.
  const cut = q.text.indexOf('?') + 1;
  const title = cut > 0 ? q.text.slice(0, cut) : q.text;
  const rest = cut > 0 ? q.text.slice(cut).trim() : '';
  return (
    <Sheet title={title} onClose={() => answer(false)}>
      {rest && <p className="hint">{rest}</p>}
      <div className="button-row" style={{ marginTop: 16 }}>
        <button type="button" className="btn" onClick={() => answer(false)}>
          Abbrechen
        </button>
        <button type="button" className="btn primary" onClick={() => answer(true)}>
          {q.yes}
        </button>
      </div>
    </Sheet>
  );
}
