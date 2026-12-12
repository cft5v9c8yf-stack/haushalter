import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { Icon, ICON_SIZE } from './Icons';

/** Where a page puts its title, line and way back: the head of the layout. */
export interface HeadSlots {
  back: HTMLElement | null;
  title: HTMLElement | null;
  line: HTMLElement | null;
  /** Right of the title: one action of the page (on "Heute": the plus to enter). */
  action: HTMLElement | null;
}

export const HeadContext = createContext<HeadSlots>({ back: null, title: null, line: null, action: null });

/**
 * A page names itself in the head: the title (otherwise the section's name),
 * one quiet line beneath, and on sub-pages the way back.
 */
export function PageHead({
  title,
  line,
  back,
  action,
}: {
  title?: string;
  line?: ReactNode;
  back?: { to: string; label: string };
  action?: ReactNode;
}) {
  const slots = useContext(HeadContext);
  return (
    <>
      {title && slots.title && createPortal(title, slots.title)}
      {line && slots.line && createPortal(line, slots.line)}
      {back &&
        slots.back &&
        createPortal(
          <Link to={back.to} className="back-link-to" title={`Zurück: ${back.label}`}>
            <Icon name="back" size={ICON_SIZE.l} plain />
            <span className="visually-hidden">Zurück: {back.label}</span>
          </Link>,
          slots.back,
        )}
      {action && (slots.action ? createPortal(action, slots.action) : action)}
      {/* Without the layout's head (tests): the title stands as a heading of its own. */}
      {!slots.title && title && <h1 className="visually-hidden">{title}</h1>}
    </>
  );
}
