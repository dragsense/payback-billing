import { useId } from "react";

export type BackdropArtProps = {
  /** Which side the orbit rings sit on; sections alternate for balance. */
  side?: "left" | "right";
};

/**
 * Shared section backdrop — the hero's vector art reused by every landing
 * section so the page reads as one design: flowing gradient ribbons, orbit
 * rings with travelling dots, and soft brand glows. Decorative only; colours
 * come from the theme tokens, so it follows light / dark.
 */
export function BackdropArt({ side = "right" }: BackdropArtProps) {
  // Gradient ids must be unique per instance on the page.
  const id = useId().replace(/:/g, "");

  return (
    <div className={`backdrop backdrop--${side}`} aria-hidden="true">
      <div className="backdrop__glow" />
      <svg
        className="backdrop__waves"
        viewBox="0 0 1440 800"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`${id}a`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0" />
            <stop offset="45%" stopColor="var(--primary)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--brand-accent)" stopOpacity="0.7" />
          </linearGradient>
          <linearGradient id={`${id}b`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="var(--brand-accent)" stopOpacity="0" />
            <stop offset="55%" stopColor="var(--brand-accent)" stopOpacity="0.5" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path
            key={`a${i}`}
            className="backdrop__wave"
            d={`M-80 ${560 + i * 18} C 280 ${420 + i * 24}, 560 ${760 - i * 10}, 900 ${520 + i * 14} S 1320 ${300 + i * 22}, 1540 ${380 + i * 16}`}
            stroke={`url(#${id}a)`}
            style={{ animationDelay: `${-i * 1.4}s` }}
          />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <path
            key={`b${i}`}
            className="backdrop__wave backdrop__wave--b"
            d={`M-80 ${180 + i * 20} C 320 ${300 + i * 16}, 700 ${80 + i * 18}, 1040 ${220 + i * 12} S 1380 ${120 + i * 20}, 1540 ${160 + i * 14}`}
            stroke={`url(#${id}b)`}
            style={{ animationDelay: `${-i * 2}s` }}
          />
        ))}
      </svg>

      <div className="backdrop__orbits">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`backdrop__ring backdrop__ring--${i}`}>
            <i />
          </span>
        ))}
      </div>
    </div>
  );
}
