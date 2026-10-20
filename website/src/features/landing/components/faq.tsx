import { Plus } from "lucide-react";
import { FAQ } from "../content";
import { FaqArt } from "./section-art";
import { SectionHead } from "./section-head";

/** Common questions — native <details>, so it works without JavaScript. */
export function LandingFaq() {
  return (
    <section id="faq" className="lp-section lp-section--tint">
      <div className="lp-section__inner">
        <SectionHead
          eyebrow={FAQ.eyebrow}
          title={FAQ.title}
          support={FAQ.support}
          art={<FaqArt />}
        />
        {/* Two independent columns, so opening one answer never moves the other side. */}
        <div className="lp-faq">
          {[0, 1].map((col) => (
            <div key={col} className="lp-faq__col">
              {FAQ.items
                .filter((_, i) => i % 2 === col)
                .map((item) => (
                  <details
                    key={item.q}
                    className="lp-faq__item"
                    open={item === FAQ.items[0]}
                  >
                    <summary>
                      {item.q}
                      <Plus className="lp-faq__icon size-4" aria-hidden="true" />
                    </summary>
                    <p>{item.a}</p>
                  </details>
                ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
