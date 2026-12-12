import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from './Icons';

export interface MenuItem {
  label: string;
  onSelect: () => void;
}

/**
 * The three dots at the end of a row: a small menu of what can be done with
 * it. Opens below the dots, closes on a choice, a tap elsewhere or Escape;
 * the arrow keys move through the items.
 */
export function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  // Near the bottom of the screen (above the bar) the menu opens upwards.
  const [upwards, setUpwards] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = [...(box.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      button.current?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      all[(i + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length]?.focus();
    }
  };

  return (
    <div className="row-menu" ref={box} onKeyDown={key}>
      <button
        ref={button}
        type="button"
        className="icon-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setUpwards(r.bottom > (window.visualViewport?.height ?? window.innerHeight) - 240);
          setOpen((o) => !o);
        }}
      >
        <Icon name="dots" plain />
      </button>
      {open && (
        <div className={upwards ? 'row-menu-list is-up' : 'row-menu-list'} role="menu" id={id} aria-label={label}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
