import {
  AlertTriangle,
  TrendingUp,
  Bell,
  CalendarDays,
  Clock,
  LayoutGrid,
  PanelLeft,
  Search,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { HERO_DASHBOARD as D } from "../content";

const CARD_ICONS: Record<(typeof D.cards)[number]["tone"], LucideIcon> = {
  pending: Clock,
  overdue: AlertTriangle,
};

/** Polyline points for one series on a 100 × 40 chart, scaled to `max`. */
const toPoints = (series: readonly number[], max: number) =>
  series
    .map(
      (v, i) =>
        `${((i / (series.length - 1)) * 100).toFixed(2)},${(38 - (v / max) * 34).toFixed(2)}`,
    )
    .join(" ");

/**
 * A laptop showing the business dashboard, drawn in code rather than a
 * screenshot so it stays sharp and follows light / dark mode. Placeholder
 * names and figures only. Everything inside the screen is sized in `em` off a
 * container-relative font size, so the screen scales as one picture.
 */
export function HeroLaptop() {
  const max = Math.max(...D.billed);
  const billed = toPoints(D.billed, max);
  const collected = toPoints(D.collected, max);

  return (
    <div className="laptop animate-rise animate-rise--delay-2" aria-hidden="true">
      <div className="laptop__lid">
        <div className="laptop__screen">
          <div className="dash">
            <aside className="dash__side">
              <div className="dash__brand">
                <span className="dash__brand-mark">{D.business.initials}</span>
                <div className="dash__brand-text">
                  <strong>{D.business.name}</strong>
                  <span>{D.product}</span>
                </div>
              </div>
              {D.nav.map((group) => (
                <div key={group.title} className="dash__group">
                  <div className="dash__group-title">{group.title}</div>
                  {group.items.map((item) => (
                    <div
                      key={item}
                      className={`dash__nav${item === D.activeNav ? " is-active" : ""}`}
                    >
                      {item === D.activeNav ? (
                        <LayoutGrid className="dash__icon" />
                      ) : (
                        <span className="dash__nav-dot" />
                      )}
                      {item}
                    </div>
                  ))}
                </div>
              ))}
            </aside>

            <div className="dash__body">
              <div className="dash__bar">
                <PanelLeft className="dash__icon dash__muted" />
                <div className="dash__search">
                  <Search className="dash__icon" />
                  {D.search}
                </div>
                <div className="dash__bar-end">
                  <span className="dash__bell">
                    <Bell className="dash__icon dash__muted" />
                    <i>{D.notifications}</i>
                  </span>
                  <span className="dash__avatar">{D.business.initials}</span>
                  <div className="dash__user">
                    <strong>{D.business.name}</strong>
                    <span>{D.business.email}</span>
                  </div>
                </div>
              </div>

              <main className="dash__main">
                <div className="dash__head">
                  <div>
                    <div className="dash__title">{D.title}</div>
                    <div className="dash__subtitle">{D.subtitle}</div>
                  </div>
                  <div className="dash__filters">
                    <span className="dash__chip">{D.currency} ▾</span>
                    <span className="dash__chip">
                      <CalendarDays className="dash__icon" />
                      {D.range}
                    </span>
                  </div>
                </div>

                <div className="dash__stats">
                  <div className="dash__card dash__card--wide">
                    <div className="dash__card-top">
                      <div>
                        <div className="dash__label">{D.collectedCard.label}</div>
                        <div className="dash__value dash__value--lg">
                          {D.collectedCard.value}
                        </div>
                      </div>
                      <span className="dash__tile dash__tile--ok">
                        <Wallet className="dash__icon" />
                      </span>
                    </div>
                    <div className="dash__note">{D.collectedCard.note}</div>
                    <div className="dash__rate">
                      <span>{D.collectedCard.rateLabel}</span>
                      <strong>{D.collectedCard.rate}%</strong>
                    </div>
                    <div className="dash__track">
                      <span style={{ width: `${D.collectedCard.rate}%` }} />
                    </div>
                  </div>
                  {D.cards.map((card) => {
                    const Icon = CARD_ICONS[card.tone];
                    return (
                      <div key={card.label} className="dash__card">
                        <div className="dash__card-top dash__card-top--start">
                          <span className={`dash__tile dash__tile--${card.tone}`}>
                            <Icon className="dash__icon" />
                          </span>
                          <div>
                            <div className="dash__label">{card.label}</div>
                            <div className="dash__value">{card.value}</div>
                            <div className="dash__note">{card.note}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="dash__grid">
                  <div className="dash__card dash__chart">
                    <div className="dash__card-title">{D.chart.title}</div>
                    <div className="dash__note">{D.chart.subtitle}</div>
                    <div className="dash__legend">
                      <span className="dash__legend--billed">{D.chart.billed}</span>
                      <span className="dash__legend--collected">{D.chart.collected}</span>
                    </div>
                    <div className="dash__plot">
                      <div className="dash__axis">
                        {D.chart.yTicks.map((tick) => (
                          <span key={tick}>{tick}</span>
                        ))}
                      </div>
                      <svg className="dash__svg" viewBox="0 0 100 40" preserveAspectRatio="none">
                        {[2, 10.5, 19, 27.5, 36].map((y) => (
                          <line
                            key={y}
                            className="dash__gridline"
                            x1="0"
                            x2="100"
                            y1={y}
                            y2={y}
                            vectorEffect="non-scaling-stroke"
                          />
                        ))}
                        <polygon className="dash__area" points={`0,38 ${billed} 100,38`} />
                        <polyline
                          className="dash__line dash__line--billed"
                          points={billed}
                          vectorEffect="non-scaling-stroke"
                        />
                        <polyline
                          className="dash__line dash__line--collected"
                          points={collected}
                          vectorEffect="non-scaling-stroke"
                        />
                      </svg>
                    </div>
                    <div className="dash__months">
                      {D.chart.xTicks.map((tick) => (
                        <span key={tick}>{tick}</span>
                      ))}
                    </div>
                  </div>

                  <div className="dash__card dash__perf">
                    <div className="dash__card-title">{D.performance.title}</div>
                    {D.performance.rates.map((rate) => (
                      <div key={rate.label} className="dash__perf-rate">
                        <div className="dash__rate">
                          <span>{rate.label}</span>
                          <strong>{rate.value}%</strong>
                        </div>
                        <div className="dash__track">
                          <span style={{ width: `${rate.value}%` }} />
                        </div>
                        <div className="dash__note">{rate.note}</div>
                      </div>
                    ))}
                    <div className="dash__perf-rows">
                      {D.performance.rows.map((row) => (
                        <div key={row.label} className="dash__rate">
                          <span>{row.label}</span>
                          <strong>{row.value}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </main>
            </div>
          </div>
        </div>
      </div>
      <div className="laptop__base" />
      <div className="laptop__float">
        <span className="laptop__float-icon">
          <TrendingUp className="size-4" />
        </span>
        <span>
          <strong>{D.float.title}</strong>
          <small>{D.float.sub}</small>
        </span>
      </div>
    </div>
  );
}
