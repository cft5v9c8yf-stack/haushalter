/** Line icons in the language of Henoch: 24er grid, stroke 1.7, round ends. */
export const ICON_STROKE = 1.7;

export const ICON_SIZE = { s: 16, m: 20, l: 24 } as const;

const P = {
  back: <path d="M19.5 12h-15M10.5 6l-6 6 6 6" />,
  chevronRight: <path d="m9.5 6 6 6-6 6" />,
  chevronLeft: <path d="m14.5 6-6 6 6 6" />,
  chevronDown: <path d="m6 9.5 6 6 6-6" />,
  chevronUp: <path d="m6 14.5 6-6 6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  dots: (
    <>
      <circle cx="6" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.8v.1" />
    </>
  ),
  trash: <path d="M4 6.5h16M9.5 6.5V4h5v2.5M6.5 6.5l1 13.5h9l1-13.5M10.5 10.5v6M13.5 10.5v6" />,
  pen: <path d="M4.5 19.5h4l10-10-4-4-10 10v4ZM13 7l4 4" />,
  // Giving: the heart
  heart: <path d="M12 20s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.4C19 15.7 12 20 12 20Z" />,
  // Fixed costs: lines of a statement
  tag: (
    <>
      <path d="M3.5 4.5v6.6a1 1 0 0 0 .3.7l8.6 8.6a1 1 0 0 0 1.4 0l6.6-6.6a1 1 0 0 0 0-1.4l-8.6-8.6a1 1 0 0 0-.7-.3H4.5a1 1 0 0 0-1 1Z" />
      <circle cx="8" cy="8" r="1.4" />
    </>
  ),
  list: <path d="M4 7h16M4 12h16M4 17h10" />,
  // Review: columns
  chart: <path d="M4 20V10M10 20V5M16 20v-7M21 20H3" />,
  // A pot
  pot: (
    <>
      <path d="M7 9h10l-1 10.5a1 1 0 0 1-1 .9H9a1 1 0 0 1-1-.9L7 9Z" />
      <path d="M6 9h12M9.5 6.5h5" />
    </>
  ),
  // Account and wallet
  wallet: (
    <>
      <rect x="3.5" y="6" width="17" height="13" rx="2" />
      <path d="M3.5 10h17M15 14.5h2.5" />
    </>
  ),
  // Saving to a file
  save: (
    <>
      <path d="M5 4h11l3 3v13H5z" />
      <path d="M8 4v5h7V4M8 20v-6h8v6" />
    </>
  ),
  // A savings goal: the sun rising
  goal: (
    <>
      <path d="M3 18h18" />
      <path d="M6 18a6 6 0 0 1 12 0" />
      <path d="M12 6V4M5.6 8.6 4.2 7.2M18.4 8.6l1.4-1.4" />
    </>
  ),
  // The reserve: a shield
  reserve: <path d="M12 3.5 19 6.5v5c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9v-5Z" />,
  // The week
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="1.5" />
      <path d="M4 9.5h16M8.5 3.5v3M15.5 3.5v3" />
    </>
  ),
  // The month: a book closed with a tick
  month: (
    <>
      <path d="M6 3.5h11a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6.5A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1-1.5Z" />
      <path d="m9 12 2 2 4-4.5" />
    </>
  ),
  house: <path d="M3.5 11 12 4l8.5 7M6 9v11h12V9M10 20v-5.5h4V20" />,
  import: <path d="M12 4v10M8.5 10.5 12 14l3.5-3.5M4.5 15.5V20h15v-4.5" />,
  export: <path d="M12 15V5M8.5 8.5 12 5l3.5 3.5M4.5 15.5V20h15v-4.5" />,
  // Income: money coming in
  income: <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />,
  // Cash: a banknote
  cash: (
    <>
      <rect x="3" y="7" width="18" height="10" rx="1.5" />
      <circle cx="12" cy="12" r="2.3" />
    </>
  ),
  // Today: Henoch's sign, the sun over the horizon and the way that leads to it
  // "Heute" in the shape of the app icon: the house before the rising sun on the horizon.
  today: (
    <>
      <path d="M1.7 18a10.3 10.3 0 0 1 20.6 0M.2 18a11.8 11.8 0 0 1 23.6 0" strokeWidth="1" opacity="0.45" />
      <path d="M1 20.6h22M1 23h22" strokeWidth="1" opacity="0.3" />
      <path d="M3.4 18a8.6 8.6 0 0 1 17.2 0Z" fill="var(--icon-gold)" stroke="none" />
      <path d="m7.2 13.7 4.8-3.8 4.8 3.8M8.6 12.6V18M15.4 12.6V18M10.9 18v-3.1h2.2V18" strokeWidth="1.25" />
      <path d="M.5 18h23" />
    </>
  ),
  arrange: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="16" height="7" rx="1.5" />
    </>
  ),
  widen: <path d="M3.5 12h17M7 8.5 3.5 12 7 15.5M17 8.5l3.5 3.5-3.5 3.5" />,
  narrow: <path d="M3.5 12H10M14 12h6.5M6.5 8.5 10 12l-3.5 3.5M17.5 8.5 14 12l3.5 3.5" />,
  pin: <path d="M9 4h6l-1 5 3 3.5H7L10 9 9 4ZM12 12.5V20" />,
  unpin: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8 12h8" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
} satisfies Record<string, JSX.Element>;

export type IconName = keyof typeof P;

/** `plain` draws in the colour of the text (buttons, chevrons); otherwise in the gold of the rose. */
export function Icon({ name, size = ICON_SIZE.m, plain, label }: { name: IconName; size?: number; plain?: boolean; label?: string }) {
  return (
    <svg
      className={plain ? 'flow-icon is-plain' : 'flow-icon'}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={ICON_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      focusable="false"
    >
      {P[name]}
    </svg>
  );
}

/** A symbol in a golden circle. */
export function IconDisc({ name, small }: { name: IconName; small?: boolean }) {
  return (
    <span className={small ? 'icon-disc small' : 'icon-disc'} aria-hidden="true">
      <Icon name={name} size={small ? 18 : 22} />
    </span>
  );
}
