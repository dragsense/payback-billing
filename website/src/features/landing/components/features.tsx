import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3,
  Boxes,
  Landmark,
  ReceiptText,
  Repeat,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { FEATURES } from "../content";
import { SectionHead } from "./section-head";

type CardKey = (typeof FEATURES.cards)[number]["key"];

/** A detailed mock of the real screen for each feature — illustrative only. */
const VISUALS: Record<CardKey, ReactNode> = {
  invoicing: (
    <div className="fx-panel">
      <div className="fx-head"><b>Sales documents</b><span className="fx-chip">Series INV-2026-####</span></div>
      {[
        ["Invoice", "INV-2026-0845", "PKR 212,400", "Filed"],
        ["Credit note", "CRN-2026-0112", "− PKR 18,000", "Sent"],
        ["Sales return", "SRT-2026-0041", "− PKR 9,500", "Posted"],
      ].map(([type, ref, amt, status], i) => (
        <div key={ref} className="fx-row fx-in" style={{ animationDelay: `${i * 0.18}s` }}>
          <span className="fx-doc">{type}</span>
          <span className="fx-col"><b>{ref}</b><small>Crescent Textiles</small></span>
          <span className="fx-amt">{amt}</span>
          <span className="fx-status" style={{ animationDelay: `${0.6 + i * 0.3}s` }}>
            <i>Draft</i><i>{status}</i>
          </span>
        </div>
      ))}
      <div className="fx-actions fx-in" style={{ animationDelay: "1.4s" }}>
        <span>Print</span><span>PDF</span><span className="is-primary">Email</span>
      </div>
    </div>
  ),
  tax: (
    <div className="fx-panel">
      <div className="fx-head"><b>Tax authorities</b><span className="fx-chip fx-chip--ok">2 connected</span></div>
      {[
        ["Federal authority", "Goods · sales tax", "128 filed"],
        ["Provincial authority", "Services · sales tax", "64 filed"],
      ].map(([name, scope, count], i) => (
        <div key={name} className="fx-row fx-in" style={{ animationDelay: `${i * 0.15}s` }}>
          <span className="fx-avatar">{name[0]}</span>
          <span className="fx-col"><b>{name}</b><small>{scope}</small></span>
          <span className="fx-amt">{count}</span>
        </div>
      ))}
      <div className="fx-row fx-in" style={{ animationDelay: "0.4s" }}>
        <span className="fx-doc">Invoice</span>
        <span className="fx-col"><b>INV-2026-0846</b><small>Just now</small></span>
        <span className="fx-status" style={{ animationDelay: "1.1s" }}>
          <i>Submitting</i><i>Filed</i>
        </span>
      </div>
    </div>
  ),
  subscriptions: (
    <div className="fx-panel">
      <div className="fx-head"><b>Pro plan · Monthly</b><span className="fx-chip">PKR 15,000</span></div>
      <div className="fx-timeline">
        {["Jan", "Feb", "Mar", "Apr", "May"].map((m, i) => (
          <div key={m} className="fx-tick" style={{ animationDelay: `${i * 0.3}s` }}>
            <span className="fx-dot" />
            <b>{m}</b>
            <small>{i < 4 ? "Invoiced" : "Next"}</small>
          </div>
        ))}
      </div>
      <div className="fx-note fx-in" style={{ animationDelay: "1.6s" }}>Next invoice raises itself on 1 May</div>
    </div>
  ),
  receivables: (
    <div className="fx-panel">
      <div className="fx-head"><b>Outstanding</b><span className="fx-big fx-in">PKR 1.36M</span></div>
      {[
        ["Current", "PKR 820K", 78, "ok"],
        ["1–30 days", "PKR 390K", 46, "warn"],
        ["60+ days", "PKR 150K", 18, "bad"],
      ].map(([label, amt, w, tone], i) => (
        <div key={label as string} className="fx-bar">
          <span>{label}</span>
          <i className={`is-${tone}`} style={{ width: `${w}%`, animationDelay: `${(i as number) * 0.2}s` }} />
          <b>{amt}</b>
        </div>
      ))}
    </div>
  ),
  inventory: (
    <div className="fx-panel">
      <div className="fx-head"><b>Stock levels</b><span className="fx-chip fx-chip--bad">1 low</span></div>
      <div className="fx-cols">
        {[["Yarn", 64], ["Fabric", 88], ["Thread", 42], ["Buttons", 72], ["Zips", 14]].map(([n, h], i) => (
          <div key={n as string} className="fx-colbar">
            <i className={(h as number) < 20 ? "is-bad" : undefined} style={{ height: `${h}%`, animationDelay: `${i * 0.12}s` }} />
            <small>{n}</small>
          </div>
        ))}
      </div>
    </div>
  ),
  reporting: (
    <div className="fx-panel">
      <div className="fx-head"><b>Revenue · 2026</b><span className="fx-chip fx-chip--ok">+18.4%</span></div>
      <svg viewBox="0 0 300 110" className="fx-chart" preserveAspectRatio="none">
        <path d="M0 95 L40 80 L80 86 L120 60 L160 66 L200 40 L240 46 L300 14 L300 110 L0 110Z" className="fx-chart__area" />
        <path d="M0 95 L40 80 L80 86 L120 60 L160 66 L200 40 L240 46 L300 14" className="fx-chart__line" pathLength={1} />
      </svg>
      <div className="fx-kpis">
        {[["Revenue", "PKR 4.8M"], ["Collected", "PKR 3.5M"], ["Overdue", "PKR 214K"]].map(([k, v], i) => (
          <div key={k} className="fx-in" style={{ animationDelay: `${0.6 + i * 0.15}s` }}><small>{k}</small><b>{v}</b></div>
        ))}
      </div>
    </div>
  ),
};

const ICONS: Record<CardKey, LucideIcon> = {
  invoicing: ReceiptText,
  tax: Landmark,
  subscriptions: Repeat,
  receivables: Wallet,
  inventory: Boxes,
  reporting: BarChart3,
};

/** How long each feature stays on screen before the next one. */
const SLIDE_MS = 5000;

/** Side-by-side layout from here up; below it the details open under the item. */
const WIDE = "(min-width: 960px)";

/**
 * Feature showcase: every feature listed on the left, the active one shown
 * with its animated visual on the right. Advances on a timer; clicking jumps,
 * hovering pauses.
 */
export function LandingFeatures() {
  const cards = FEATURES.cards;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  // On small screens the details sit inside the list — auto-advancing would
  // make the page jump while someone reads, so only clicks move it there.
  const [wide, setWide] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (paused || !wide) return;
    const t = setTimeout(() => setActive((i) => (i + 1) % cards.length), SLIDE_MS);
    return () => clearTimeout(t);
  }, [active, paused, wide, cards.length]);

  const card = cards[active];
  // key remounts the visual so its animation replays on every slide.
  const stage = (
    <div key={card.key} className="showcase__stage">
      <div className="showcase__visual">{VISUALS[card.key]}</div>
      <div className="showcase__caption">
        <span className="showcase__count">
          {String(active + 1).padStart(2, "0")} / {String(cards.length).padStart(2, "0")}
        </span>
        <h3>{card.title}</h3>
        <p>{card.desc}</p>
        <ul>
          {card.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </div>
    </div>
  );

  return (
    <section id="features" className="lp-section lp-section--tint">
      <div className="lp-section__inner">
        <SectionHead
          eyebrow={FEATURES.eyebrow}
          title={FEATURES.title}
          support={FEATURES.support}
        />
        <div
          className="showcase"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <ol className="showcase__list">
            {cards.map((item, i) => (
              <li key={item.key}>
                <button
                  type="button"
                  className={`showcase__item${i === active ? " is-active" : ""}`}
                  aria-current={i === active}
                  onClick={(e) => {
                    setActive(i);
                    if (wide) return;
                    // The item above collapsing moves this one up — bring it back into view.
                    const item = e.currentTarget;
                    requestAnimationFrame(() => item.scrollIntoView({ behavior: "smooth", block: "start" }));
                  }}
                >
                  <span className="showcase__text">
                    <span className="showcase__title">{item.title}</span>
                    <span className="showcase__desc">{item.desc}</span>
                  </span>
                  {(() => {
                    const Icon = ICONS[item.key];
                    return <Icon className="showcase__icon" aria-hidden="true" />;
                  })()}
                  {i === active && wide ? (
                    <span
                      key={active}
                      className={`showcase__progress${paused ? " is-paused" : ""}`}
                      style={{ animationDuration: `${SLIDE_MS}ms` }}
                    />
                  ) : null}
                </button>
                {i === active && !wide ? stage : null}
              </li>
            ))}
          </ol>

          {wide ? stage : null}
        </div>
      </div>
    </section>
  );
}
