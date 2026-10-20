/**
 * Minimal line illustrations that sit beside section headers. Theme tokens
 * only (primary, accent, border, card), so they follow light / dark.
 */

const P = "var(--primary)";
const A = "var(--brand-accent)";
const LINE = "color-mix(in oklch, var(--primary) 35%, var(--border))";
const CARD = "var(--card)";

/** Three plan cards rising in height, the middle one highlighted. */
export function PlansArt() {
  const cols = [
    { x: 30, h: 70, c: LINE, f: CARD },
    { x: 100, h: 110, c: P, f: CARD },
    { x: 170, h: 88, c: LINE, f: CARD },
  ];
  return (
    <svg viewBox="0 0 260 180" className="lp-art" aria-hidden="true">
      <path d="M16 160h228" stroke={LINE} />
      {cols.map((col, i) => (
        <g key={col.x}>
          <rect x={col.x} y={160 - col.h} width="60" height={col.h} rx="10" fill={col.f} stroke={col.c} strokeWidth={i === 1 ? 2 : 1} />
          {[0, 1, 2].map((r) => (
            <g key={r}>
              <circle cx={col.x + 14} cy={160 - col.h + 22 + r * 16} r="3" fill={A} />
              <rect x={col.x + 22} y={160 - col.h + 20 + r * 16} width="26" height="4" rx="2" fill={LINE} />
            </g>
          ))}
        </g>
      ))}
      <rect x="112" y="38" width="36" height="12" rx="6" fill={P} />
      <path className="lp-art__float" d="M130 14l4 8 9 1.3-6.5 6.3 1.5 9-8-4.2-8 4.2 1.5-9-6.5-6.3 9-1.3z" fill={A} />
    </svg>
  );
}

/** Two speech bubbles: a question and an answer. */
export function FaqArt() {
  return (
    <svg viewBox="0 0 260 180" className="lp-art" aria-hidden="true">
      <rect x="20" y="22" width="150" height="70" rx="18" fill={CARD} stroke={LINE} />
      <path d="M48 92l-6 18 22-18" fill={CARD} stroke={LINE} strokeLinejoin="round" />
      <text x="48" y="68" fontSize="30" fontWeight="700" fill={P}>?</text>
      <rect x="76" y="44" width="70" height="6" rx="3" fill={LINE} />
      <rect x="76" y="58" width="48" height="6" rx="3" fill={LINE} />
      <g className="lp-art__float">
        <rect x="96" y="96" width="144" height="62" rx="18" fill={P} opacity="0.12" />
        <rect x="96" y="96" width="144" height="62" rx="18" fill="none" stroke={P} opacity="0.5" />
        <circle cx="122" cy="127" r="10" fill={A} />
        <path d="M117 127l4 4 7-8" stroke={CARD} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="142" y="116" width="78" height="6" rx="3" fill={P} opacity="0.45" />
        <rect x="142" y="130" width="54" height="6" rx="3" fill={P} opacity="0.3" />
      </g>
    </svg>
  );
}
