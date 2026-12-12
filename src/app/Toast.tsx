import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AskHost } from './ask';

/** A step the message offers, such as "Rückgängig". */
export interface ToastAction {
  label: string;
  run: () => void;
}

type Show = (message: string, action?: ToastAction) => void;

const ToastContext = createContext<Show>(() => {});

/** Short, quiet status messages ("Gespeichert", "Nicht gespeichert"). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const [visible, setVisible] = useState(false);
  const [action, setAction] = useState<ToastAction | undefined>();
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const show = useCallback<Show>((m, a) => {
    setMessage(m);
    setAction(a);
    setVisible(true);
    clearTimeout(timer.current);
    // With a step to take, it stays long enough to reach it.
    timer.current = setTimeout(() => setVisible(false), a ? 6000 : 1800);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={`toast${visible ? ' show' : ''}${action ? ' with-action' : ''}`} role="status" aria-live="polite">
        {message}
        {action && visible && (
          <button
            type="button"
            className="toast-action"
            onClick={() => {
              setVisible(false);
              action.run();
            }}
          >
            {action.label}
          </button>
        )}
      </div>
      <AskHost />
    </ToastContext.Provider>
  );
}

export const useToast = (): Show => useContext(ToastContext);
