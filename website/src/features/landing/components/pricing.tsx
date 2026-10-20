import { Check } from "lucide-react";
import { Button } from "@/components/ui";
import { PRICING } from "../content";
import { PlansArt } from "./section-art";
import { SectionHead } from "./section-head";

export function LandingPricing() {
  return (
    <section id="pricing" className="lp-section">
      <div className="lp-section__inner">
        <SectionHead
          eyebrow={PRICING.eyebrow}
          title={PRICING.title}
          support={PRICING.support}
          art={<PlansArt />}
        />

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
              <p className="lp-plan__note">{PRICING.setupNote}</p>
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
      </div>
    </section>
  );
}
