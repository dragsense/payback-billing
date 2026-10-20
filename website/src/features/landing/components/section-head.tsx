import type { ReactNode } from "react";

export type SectionHeadProps = {
  eyebrow: string;
  title: string;
  support?: string;
  /** Small illustration shown to the right on wide screens. */
  art?: ReactNode;
};

/** Eyebrow pill, title and support line — the same header on every section. */
export function SectionHead({
  eyebrow,
  title,
  support,
  art,
}: SectionHeadProps) {
  return (
    <header className={art ? "lp-head lp-head--art" : "lp-head"}>
      <div className="lp-head__text">
        <p className="lp-eyebrow">{eyebrow}</p>
        <h2 className="lp-title">{title}</h2>
        {support ? <p className="lp-support">{support}</p> : null}
      </div>
      {art ? <div className="lp-head__art">{art}</div> : null}
    </header>
  );
}
