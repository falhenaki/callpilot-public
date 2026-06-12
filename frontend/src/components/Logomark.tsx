/**
 * CallPilot mark — three ascending rounded bars: a call being handled and moving
 * forward. Flat, single-color (inherits currentColor), crisp at any size.
 */
export function Logomark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <rect x="4" y="13" width="4" height="7" rx="2" />
      <rect x="10" y="9" width="4" height="11" rx="2" />
      <rect x="16" y="4" width="4" height="16" rx="2" />
    </svg>
  );
}
