import type { IconName } from '../ui/Icons';

export interface Section {
  path: string;
  label: string;
  icon: IconName;
}

/** Five sections, "Heute" in the middle. The app always starts on "Heute". */
export const SECTIONS: readonly Section[] = [
  { path: '/woche', label: 'Woche', icon: 'calendar' },
  { path: '/toepfe', label: 'Töpfe', icon: 'pot' },
  { path: '/', label: 'Heute', icon: 'today' },
  { path: '/monat', label: 'Monat', icon: 'month' },
  { path: '/mehr', label: 'Mehr', icon: 'dots' },
];

/** Sub-pages that belong to "Heute". */
const TODAY_ALSO = ['/eintragen', '/eintrag'];

export function inSection(s: Section, pathname: string): boolean {
  if (s.path === '/') return pathname === '/' || TODAY_ALSO.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  return pathname === s.path || pathname.startsWith(`${s.path}/`);
}

/** Pages that use the full width of a wide screen (the iPad, 0.16.0); the rest keep a readable column. */
const WIDE = [/^\/$/, /^\/woche$/, /^\/mehr\/kontostand\/[^/]+$/];

export function isWide(pathname: string): boolean {
  return WIDE.some((r) => r.test(pathname));
}

export const SETUP_PATH = '/einrichtung';
