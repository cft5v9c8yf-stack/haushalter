/** The app's sign: the sun, wider than the house, embracing it, on the horizon. */
export function AppLogo({ size = 64 }: { size?: number }) {
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} role="img" aria-label="Haushalter">
      <rect width="512" height="512" fill="#f6f4ef" />
      <g fill="none" stroke="#d6d1c6" strokeWidth="4">
        <path d="M0 366h512M0 400h512M0 448h512M0 502h512" />
        <path d="M60 340a196 196 0 0 1 392 0M30 340a226 226 0 0 1 452 0" />
      </g>
      <path d="M92 340a164 164 0 0 1 328 0Z" fill="#c49c00" />
      <g fill="none" stroke="#1d2330" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M176 262 256 200l80 62" />
        <path d="M196 247v93M316 247v93" />
        <path d="M240 340v-40h32v40" />
        <path d="M0 340h512" />
      </g>
    </svg>
  );
}
