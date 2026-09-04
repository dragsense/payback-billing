import { Check } from "lucide-react";
import { FBR } from "../content";

function FbrInvoiceMockup() {
  return (
    <div className="lp-fbr-mock">
      <div className="lp-fbr-mock__chrome">
        <span className="lp-fbr-mock__dot lp-fbr-mock__dot--r" />
        <span className="lp-fbr-mock__dot lp-fbr-mock__dot--y" />
        <span className="lp-fbr-mock__dot lp-fbr-mock__dot--g" />
        <span className="lp-fbr-mock__chrome-label">FBR Invoice — Auto-submitted</span>
      </div>

      <div className="lp-fbr-mock__body">
        <div className="lp-fbr-mock__head">
          <div>
            <div className="lp-fbr-mock__eyebrow">Sale Invoice</div>
            <div className="lp-fbr-mock__inv">INV-2025-0842</div>
            <div className="lp-fbr-mock__date">25 May 2025</div>
          </div>
          <div className="lp-fbr-mock__badge">
            <span className="lp-fbr-mock__badge-dot" />
            FBR Submitted
          </div>
        </div>

        <div className="lp-fbr-mock__parties">
          {[
            {
              label: "Seller",
              name: "Acme Services Ltd.",
              ntn: "NTN: 1234567",
              strn: "STRN: 9876543",
            },
            {
              label: "Buyer",
              name: "Ali Traders",
              ntn: "NTN: 7654321",
              strn: "Registered",
            },
          ].map((party) => (
            <div key={party.label}>
              <div className="lp-fbr-mock__party-label">{party.label}</div>
              <div className="lp-fbr-mock__party-name">{party.name}</div>
              <div className="lp-fbr-mock__party-meta">{party.ntn}</div>
              <div className="lp-fbr-mock__party-meta">{party.strn}</div>
            </div>
          ))}
        </div>

        <table className="lp-fbr-mock__table">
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
              <td className="is-muted">Sales Tax (5%) — SRO 1217(I)/2025</td>
              <td className="is-muted">PKR 750</td>
            </tr>
            <tr className="is-total">
              <td>Total</td>
              <td>PKR 15,750</td>
            </tr>
          </tbody>
        </table>

        <div className="lp-fbr-mock__meta">
          {[
            { label: "HS Code", value: "9021.39.0000" },
            { label: "Sale Type", value: "Goods / Std. Rate" },
            { label: "UoM", value: "Numbers / Pieces" },
          ].map((row) => (
            <div key={row.label} className="lp-fbr-mock__meta-cell">
              <div className="lp-fbr-mock__meta-label">{row.label}</div>
              <div className="lp-fbr-mock__meta-value">{row.value}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LandingFbr() {
  return (
    <section id="fbr" className="lp-section">
      <div className="lp-section__inner lp-fbr">
        <div className="lp-fbr__copy">
          <p className="lp-eyebrow">{FBR.eyebrow}</p>
          <h2 className="lp-title">{FBR.title}</h2>
          <p className="lp-support">{FBR.support}</p>

          <div className="lp-fbr__points">
            {FBR.points.map((point) => (
              <div key={point.title} className="lp-fbr__point">
                <div className="lp-fbr__check">
                  <Check className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <div className="lp-fbr__point-title">{point.title}</div>
                  <div className="lp-fbr__point-desc">{point.desc}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="lp-fbr__fee">
            <div className="lp-fbr__fee-title">{FBR.feeTitle}</div>
            <p className="lp-fbr__fee-body">{FBR.feeBody}</p>
          </div>
        </div>

        <div className="lp-fbr__visual">
          <FbrInvoiceMockup />
        </div>
      </div>
    </section>
  );
}
