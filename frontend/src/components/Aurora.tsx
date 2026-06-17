import { cn } from "@/lib/utils";

/**
 * Ambient cinematic backdrop — drifting aurora light (signal emerald → cyan → violet)
 * over the ink canvas, with an optional faint perspective grid. Pure CSS, GPU-friendly
 * (transform/opacity only), and auto-stilled by the global prefers-reduced-motion rule.
 * Always decorative: pointer-events-none, aria-hidden.
 */
export function Aurora({
  className,
  grid = false,
  intensity = "default",
}: {
  className?: string;
  grid?: boolean;
  intensity?: "subtle" | "default" | "bold";
}) {
  const op = intensity === "bold" ? "opacity-90" : intensity === "subtle" ? "opacity-40" : "opacity-70";
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className={cn("absolute inset-0", op)}>
        <span className="absolute -left-[12%] top-[-18%] size-[55vw] max-w-[760px] rounded-full bg-[radial-gradient(circle,oklch(0.82_0.162_168/0.40),transparent_62%)] blur-3xl animate-aurora" />
        <span
          className="absolute right-[-10%] top-[6%] size-[48vw] max-w-[680px] rounded-full bg-[radial-gradient(circle,oklch(0.78_0.128_210/0.34),transparent_64%)] blur-3xl animate-aurora"
          style={{ animationDelay: "-7s", animationDuration: "26s" }}
        />
        <span
          className="absolute left-[28%] bottom-[-22%] size-[50vw] max-w-[700px] rounded-full bg-[radial-gradient(circle,oklch(0.62_0.20_286/0.30),transparent_66%)] blur-3xl animate-aurora"
          style={{ animationDelay: "-14s", animationDuration: "30s" }}
        />
      </div>
      {grid && (
        <div
          className="absolute inset-0 opacity-[0.06] [mask-image:linear-gradient(to_bottom,transparent,black_30%,black_70%,transparent)]"
          style={{
            backgroundImage:
              "linear-gradient(oklch(0.97 0.005 250) 1px, transparent 1px), linear-gradient(90deg, oklch(0.97 0.005 250) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
      )}
    </div>
  );
}

/** A small animated equalizer — the live "voice" telltale. Honors reduced motion via CSS. */
export function SignalBars({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex h-3.5 items-center gap-[3px]", className)} aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="h-full w-[3px] origin-center rounded-full bg-current"
          style={{
            animation: "signal-eq 1.05s var(--ease-float) infinite",
            animationDelay: `${i * 0.13}s`,
          }}
        />
      ))}
    </span>
  );
}
