import { Check } from "lucide-react";
import { TAX_INTEGRATIONS } from "../content";

function TaxInvoiceMockup() {
  return (
    <div className="lp-tax-mock">
      <div className="lp-tax-mock__chrome">
        <span className="lp-tax-mock__dot lp-tax-mock__dot--r" />
        <span className="lp-tax-mock__dot lp-tax-mock__dot--y" />
        <span className="lp-tax-mock__dot lp-tax-mock__dot--g" />
        <span className="lp-tax-mock__chrome-label">Digital invoice — auto-submitted</span>
      </div>

      <div className="lp-tax-mock__body">
        <div className="lp-tax-mock__head">
          <div>
            <div className="lp-tax-mock__eyebrow">Sale Invoice</div>
            <div className="lp-tax-mock__inv">INV-2025-0842</div>
            <div className="lp-tax-mock__date">25 May 2025</div>
          </div>
          <div className="lp-tax-mock__badge">
            <span className="lp-tax-mock__badge-dot" />
            Tax authority: Submitted
          </div>
        </div>

        <div className="lp-tax-mock__parties">
          {[
            {
              label: "Seller",
              name: "Acme Services Ltd.",
              ntn: "Tax ID: 1234567",
              strn: "Sales tax reg.: 9876543",
            },
            {
              label: "Buyer",
              name: "Ali Traders",
              ntn: "Tax ID: 7654321",
              strn: "Registered",
            },
          ].map((party) => (
            <div key={party.label}>
              <div className="lp-tax-mock__party-label">{party.label}</div>
              <div className="lp-tax-mock__party-name">{party.name}</div>
              <div className="lp-tax-mock__party-meta">{party.ntn}</div>
              <div className="lp-tax-mock__party-meta">{party.strn}</div>
            </div>
          ))}
        </div>

        <table className="lp-tax-mock__table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Monthly Subscription — Pro Plan</td>
              <td>PKR 15,000</td>
            </tr>
            <tr>
              <td className="is-muted">Sales Tax (5%)</td>
              <td className="is-muted">PKR 750</td>
            </tr>
            <tr className="is-total">
              <td>Total</td>
              <td>PKR 15,750</td>
            </tr>
          </tbody>
        </table>

        <div className="lp-tax-mock__meta">
          {[
            { label: "HS Code", value: "9021.39.0000" },
            { label: "Sale Type", value: "Goods / Std. Rate" },
            { label: "UoM", value: "Numbers / Pieces" },
          ].map((row) => (
            <div key={row.label} className="lp-tax-mock__meta-cell">
              <div className="lp-tax-mock__meta-label">{row.label}</div>
              <div className="lp-tax-mock__meta-value">{row.value}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LandingTaxIntegrations() {
  return (
    <section id="tax-integrations" className="lp-section">
      <div className="lp-section__inner lp-tax">
        <div className="lp-tax__copy">
          <p className="lp-eyebrow">{TAX_INTEGRATIONS.eyebrow}</p>
          <h2 className="lp-title">{TAX_INTEGRATIONS.title}</h2>
          <p className="lp-support">{TAX_INTEGRATIONS.support}</p>

          <div className="lp-tax__points">
            {TAX_INTEGRATIONS.points.map((point) => (
              <div key={point.title} className="lp-tax__point">
                <div className="lp-tax__check">
                  <Check className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="lp-tax__point-title">{point.title}</div>
                  <div className="lp-tax__point-desc">{point.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lp-tax__visual">
          <TaxInvoiceMockup />
        </div>
      </div>
    </section>
  );
}
