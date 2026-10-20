import {
  ArrowRight,
  Coins,
  Headphones,
  LayoutGrid,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { HERO } from "../content";
import { BackdropArt } from "./backdrop-art";
import { HeroLaptop } from "./hero-laptop";

const HIGHLIGHT_ICONS: Record<(typeof HERO.highlights)[number]["icon"], LucideIcon> = {
  shield: ShieldCheck,
  currency: Coins,
  support: Headphones,
};

/** Brand-first hero — Payback home copy beside a laptop showing the dashboard. */
export function LandingHero() {
  return (
    <section className="hero" aria-label="Payback Billing">
      <BackdropArt side="right" />
      <div className="hero__content">
        <div className="hero__badge animate-rise">
          <Sparkles className="size-3.5" aria-hidden="true" />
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
            <ArrowRight className="hero__cta-arrow size-4" aria-hidden="true" />
          </a>
          <a className="hero__cta-ghost" href={HERO.ctaSecondary.href}>
            <LayoutGrid className="size-4" aria-hidden="true" />
            {HERO.ctaSecondary.label}
          </a>
        </div>

        <div className="hero__trust animate-rise animate-rise--delay-3">
          <div className="hero__avatars" aria-hidden="true">
            {HERO.avatars.map((initials) => (
              <span key={initials}>{initials}</span>
            ))}
          </div>
          <p>
            <strong>{HERO.trust.value}</strong> {HERO.trust.label}
          </p>
        </div>

        <ul className="hero__highlights animate-rise animate-rise--delay-3">
          {HERO.highlights.map((item) => {
            const Icon = HIGHLIGHT_ICONS[item.icon];
            return (
              <li key={item.label}>
                <Icon className="size-4" aria-hidden="true" />
                {item.label}
              </li>
            );
          })}
        </ul>
      </div>

      <HeroLaptop />
    </section>
  );
}
