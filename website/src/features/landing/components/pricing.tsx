import { Check } from "lucide-react";
import { Button } from "@/components/ui";
import { PRICING } from "../content";

export function LandingPricing() {
  return (
    <section id="pricing" className="lp-section">
      <div className="lp-section__inner">
        <p className="lp-eyebrow">{PRICING.eyebrow}</p>
        <h2 className="lp-title">{PRICING.title}</h2>
        <p className="lp-support lp-support--mb">{PRICING.support}</p>

        <div className="lp-pricing">
          {PRICING.plans.map((plan) => (
            <article
              key={plan.tier}
              className={`lp-plan${plan.featured ? " lp-plan--featured" : ""}`}
            >
              {plan.featured ? (
                <div className="lp-plan__ribbon">Most Popular</div>
              ) : null}
              <div
                className={`lp-plan__tier${plan.featured ? " is-featured" : ""}`}
              >
                {plan.tier}
              </div>
              <p className="lp-plan__desc">{plan.desc}</p>
              <ul className="lp-plan__list">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <Check className="size-4 shrink-0" aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <Button
                asChild
                variant={plan.featured ? "secondary" : "outline"}
                className="w-full"
              >
                <a href="#contact">{plan.cta}</a>
              </Button>
            </article>
          ))}
        </div>

        <div className="lp-tax__fee lp-pricing__fee">
          <div className="lp-tax__fee-title">{PRICING.feeTitle}</div>
          <p className="lp-tax__fee-body">{PRICING.feeBody}</p>
        </div>
      </div>
    </section>
  );
}
