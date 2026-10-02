import { useEffect, useMemo, useState } from "react";
import { notify } from "../toast";

export type CelebrationOptions = {
  title: string;
  description?: string;
  /** How long the confetti runs, in ms. Default 4500. */
  duration?: number;
};

const EVENT = "app:celebrate";

/**
 * Celebrate a win — confetti across the screen, with the message shown as the
 * regular success toast (no extra bar, so nothing overlaps the toasts).
 * Callable from anywhere, like `notify`.
 *
 * @example
 * celebrate({ title: t("billings.celebrate.title"), description: billing.title });
 */
export function celebrate(options: CelebrationOptions): void {
  if (typeof window === "undefined") return;
  notify.success(options.title, { description: options.description });
  window.dispatchEvent(new CustomEvent<CelebrationOptions>(EVENT, { detail: options }));
}

const CONFETTI_COLORS = [
  "#f43f5e",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#a855f7",
  "#ec4899",
];

/**
 * The confetti layer behind `celebrate()`. Mount once near the app root.
 * Click-through, so it never blocks the page.
 */
export function CelebrationStrip() {
  const [burst, setBurst] = useState<{ key: number; duration: number } | null>(
    null,
  );

  useEffect(() => {
    const onCelebrate = (event: Event) => {
      const detail = (event as CustomEvent<CelebrationOptions>).detail;
      setBurst({ key: Date.now(), duration: detail.duration ?? 4500 });
    };
    window.addEventListener(EVENT, onCelebrate);
    return () => window.removeEventListener(EVENT, onCelebrate);
  }, []);

  useEffect(() => {
    if (!burst) return;
    const id = window.setTimeout(() => setBurst(null), burst.duration);
    return () => window.clearTimeout(id);
  }, [burst]);

  // New random confetti for each burst.
  const pieces = useMemo(
    () =>
      Array.from({ length: 80 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.2,
        duration: 2.2 + Math.random() * 1.8,
        size: 6 + Math.random() * 6,
        rotate: Math.random() * 360,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        round: i % 3 === 0,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [burst?.key],
  );

  if (!burst) return null;

  return (
    <div
      key={burst.key}
      className="celebrate-confetti pointer-events-none fixed inset-0 z-[90] overflow-hidden"
      aria-hidden
    >
      <style>{`
        @keyframes celebrate-fall {
          0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .celebrate-confetti { display: none; }
        }
      `}</style>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 block"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.45,
            background: p.color,
            borderRadius: p.round ? "9999px" : "2px",
            transform: `rotate(${p.rotate}deg)`,
            animation: `celebrate-fall ${p.duration}s ${p.delay}s ease-in forwards`,
          }}
        />
      ))}
    </div>
  );
}
