import { MARQUEE_ITEMS } from "../content";

export function LandingMarquee() {
  const items = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];

  return (
    <div className="lp-marquee" aria-hidden="true">
      <div className="lp-marquee__track">
        {items.map((item, i) => (
          <span key={`${item}-${i}`} className="lp-marquee__item">
            <span className="lp-marquee__dot" />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
