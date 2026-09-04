import {
  Activity,
  Banknote,
  CreditCard,
  LayoutDashboard,
  ShieldCheck,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { FEATURES } from "../content";

const ICONS: Record<(typeof FEATURES.items)[number]["icon"], LucideIcon> = {
  "credit-card": CreditCard,
  banknote: Banknote,
  shield: ShieldCheck,
  "user-plus": UserPlus,
  activity: Activity,
  layout: LayoutDashboard,
};

export function LandingFeatures() {
  return (
    <section id="features" className="lp-section lp-section--muted">
      <div className="lp-section__inner">
        <p className="lp-eyebrow">{FEATURES.eyebrow}</p>
        <h2 className="lp-title lp-title--narrow">{FEATURES.title}</h2>

        <div className="lp-features">
          {FEATURES.items.map((feature) => {
            const Icon = ICONS[feature.icon];
            return (
              <article key={feature.title} className="lp-feature">
                <div className="lp-feature__icon">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <h3 className="lp-feature__title">{feature.title}</h3>
                <p className="lp-feature__desc">{feature.desc}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
