/**
 * CallPilot mark — a voice signal radiating outward: a core dot with concentric
 * pulse arcs opening to the right. Reads as a call going out and being heard.
 * Stroke + fill inherit currentColor, crisp at any size.
 */
export function Logomark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="8" cy="12" r="1.9" fill="currentColor" stroke="none" />
      <path d="M13 7.5a7.5 7.5 0 0 1 0 9" />
      <path d="M17 4.5a12 12 0 0 1 0 15" opacity="0.6" />
    </svg>
  );
}
