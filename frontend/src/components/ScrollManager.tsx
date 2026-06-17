import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * SPA scroll behaviour. On navigation: if the URL has a hash, scroll that section
 * into view (so footer/nav anchor links like /company#callers actually land on the
 * section); otherwise scroll to the top (React Router keeps scroll position by default,
 * which made fresh pages open mid-scroll). Honors prefers-reduced-motion.
 */
export function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = reduce ? "auto" : "smooth";

    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      // The target may mount a tick after navigation; retry briefly.
      let tries = 0;
      const tick = () => {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior, block: "start" });
        } else if (tries++ < 10) {
          requestAnimationFrame(tick);
        }
      };
      tick();
      return;
    }

    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname, hash]);

  return null;
}
