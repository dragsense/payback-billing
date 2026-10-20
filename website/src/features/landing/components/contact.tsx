import { useState, type ChangeEvent, type FormEvent } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui";
import { getSiteConfig } from "@/config";
import { CONTACT } from "../content";
import { SectionHead } from "./section-head";

type FormState = {
  firstName: string;
  lastName: string;
  businessName: string;
  email: string;
  phone: string;
  plan: string;
  message: string;
};

const EMPTY: FormState = {
  firstName: "",
  lastName: "",
  businessName: "",
  email: "",
  phone: "",
  plan: "starter",
  message: "",
};

/** Contact form — same fields/copy as Payback home; posts to `POST /contact`. */
export function LandingContact() {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const planLabel =
      CONTACT.plans.find((p) => p.value === form.plan)?.label ?? form.plan;
    try {
      const base = getSiteConfig().apiUrl.replace(/\/$/, "");
      const res = await fetch(`${base}/contact`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ ...form, plan: planLabel }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const detail = Array.isArray(body?.message)
          ? body.message.join(", ")
          : body?.message;
        throw new Error(
          res.status === 400 && detail
            ? `Please check your details: ${detail}`
            : res.status === 429
              ? "Too many attempts. Please wait a minute and try again."
              : "Could not send your message. Please try again in a moment.",
        );
      }
      setSent(true);
      setForm(EMPTY);
    } catch (err) {
      setError(
        err instanceof Error && !(err instanceof TypeError)
          ? err.message
          : "Could not send your message. Please try again in a moment.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="contact" className="lp-section lp-section--brand">
      <div className="lp-section__inner lp-contact">
        <div>
          <SectionHead
            eyebrow={CONTACT.eyebrow}
            title={CONTACT.title}
            support={CONTACT.support}
          />

          <div className="lp-contact__points">
            {CONTACT.points.map((point) => (
              <div key={point.title} className="lp-contact__point">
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

        <form className="lp-form" onSubmit={onSubmit}>
          <div className="lp-form__head">
            <h3 className="lp-form__title">{CONTACT.formTitle}</h3>
            <p className="lp-form__desc">{CONTACT.formDesc}</p>
          </div>

          {sent ? (
            <p className="lp-form__ok">Message sent successfully ✓</p>
          ) : null}
          {error ? (
            <p className="lp-form__ok" role="alert" style={{ color: "var(--destructive, #dc2626)" }}>
              {error}
            </p>
          ) : null}

          <div className="lp-form__row">
            <input
              className="lp-input"
              name="firstName"
              placeholder="First name"
              value={form.firstName}
              onChange={onChange}
              required
            />
            <input
              className="lp-input"
              name="lastName"
              placeholder="Last name"
              value={form.lastName}
              onChange={onChange}
              required
            />
          </div>

          <input
            className="lp-input"
            name="businessName"
            placeholder="Business name"
            value={form.businessName}
            onChange={onChange}
            required
          />
          <input
            className="lp-input"
            name="email"
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={onChange}
            required
          />
          <input
            className="lp-input"
            name="phone"
            placeholder="Phone / WhatsApp"
            value={form.phone}
            onChange={onChange}
          />
          <select
            className="lp-input"
            name="plan"
            value={form.plan}
            onChange={onChange}
            aria-label="Select plan"
          >
            {CONTACT.plans.map((plan) => (
              <option key={plan.value} value={plan.value}>
                {plan.label}
              </option>
            ))}
          </select>
          <textarea
            className="lp-input lp-input--area"
            name="message"
            placeholder="Message (optional)"
            value={form.message}
            onChange={onChange}
            rows={4}
          />

          <Button
            type="submit"
            className="w-full"
            disabled={loading || sent}
          >
            {loading ? "Sending..." : sent ? "Sent ✓" : "Send message"}
          </Button>
        </form>
      </div>
    </section>
  );
}
