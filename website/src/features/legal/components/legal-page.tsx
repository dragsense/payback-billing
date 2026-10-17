import { getSiteConfig } from "@/config";
import { CONTACT } from "@/features/landing/content";
import type { LegalDocument } from "../content";

export type LegalPageProps = {
  document: LegalDocument;
};

/** One legal document (terms or privacy) with a contact block at the end. */
export function LegalPage({ document }: LegalPageProps) {
  const { name, supportEmail } = getSiteConfig();

  return (
    <article className="lp-section">
      <div className="lp-section__inner legal">
        <p className="lp-eyebrow">{name}</p>
        <h1 className="lp-title legal__title">{document.title}</h1>
        <p className="legal__updated">Last updated: {document.updated}</p>
        <p className="legal__intro">{document.intro}</p>

        {document.sections.map((section) => (
          <section key={section.title} className="legal__section">
            <h2>{section.title}</h2>
            {section.body ? <p>{section.body}</p> : null}
            {section.points ? (
              <ul>
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}

        <section className="legal__section">
          <h2>Contact us</h2>
          <ul>
            {CONTACT.details.map((detail) => (
              <li key={detail.label}>
                {detail.label}: <a href={detail.href}>{detail.value}</a>
              </li>
            ))}
            {supportEmail ? (
              <li>
                Technical support:{" "}
                <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
              </li>
            ) : null}
          </ul>
        </section>
      </div>
    </article>
  );
}
