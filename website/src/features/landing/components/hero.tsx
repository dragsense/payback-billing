import { HERO } from "../content";
import { HeroCover } from "./hero-cover";

/** Brand-first hero — Payback home copy, redesigned over full-bleed cover. */
export function LandingHero() {
  return (
    <section className="hero" aria-label="Payback Billing">
      <HeroCover />
      <div className="hero__veil" aria-hidden="true" />
      <div className="hero__fade" aria-hidden="true" />

      <div className="hero__content">
        <div className="hero__badge animate-rise">
          <span className="hero__badge-dot" aria-hidden="true" />
          {HERO.badge}
        </div>

        <h1 className="hero__title animate-rise animate-rise--delay-1">
          {HERO.titleBefore}{" "}
          <span className="hero__title-accent">{HERO.titleAccent}</span>{" "}
          {HERO.titleAfter}
        </h1>

        <p className="hero__support animate-rise animate-rise--delay-2">
          {HERO.support}
        </p>

        <div className="hero__cta animate-rise animate-rise--delay-3">
          <a className="hero__cta-primary" href={HERO.ctaPrimary.href}>
            {HERO.ctaPrimary.label}
          </a>
          <a className="hero__cta-ghost" href={HERO.ctaSecondary.href}>
            {HERO.ctaSecondary.label}
          </a>
        </div>

        <div className="hero__stats animate-rise animate-rise--delay-3">
          {HERO.stats.map((stat) => (
            <div key={stat.label} className="hero__stat">
              <div className="hero__stat-value">{stat.value}</div>
              <div className="hero__stat-label">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
