import { z } from "zod";

/**
 * How a business is addressed on the web, and how a request's Host maps back to
 * one. Shared so the form, the API and the middleware cannot disagree.
 *
 * A business's `domain` is stored as **one of two things**:
 *
 *  - a bare label — `apex` — which is served at `apex.<platform domain>`
 *  - a full custom domain — `abc.com`, `abc.xyz.com` — served as itself
 *
 * A stored value never includes the platform domain. `apex.paybackbilling.com`
 * is rejected on save; it is what `apex` *resolves to*, not what is stored.
 */

/** A single DNS label: lowercase alphanumerics and inner hyphens. */
const LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/** Two or more labels with a letters-only TLD — `abc.com`, `a.b.co.uk`. */
const FULL_DOMAIN =
  /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;

/**
 * Labels that are never a business, because the platform itself answers on
 * them. Kept here rather than only in env so the *form* can reject them too,
 * before a request is ever made.
 */
export const RESERVED_LABELS = [
  "www",
  "api",
  "app",
  "admin",
  "staging",
  "testing",
  "test",
  "dev",
  "demo",
  "inbox",
  "server",
  "mail",
  "smtp",
  "ftp",
  "cdn",
  "static",
  "assets",
  "impersonate",
  "portal",
  "billing",
  "status",
] as const;

export type DomainKind = "subdomain" | "custom";

export type DomainCheck =
  | { ok: true; kind: DomainKind; value: string }
  | { ok: false; reason: DomainError };

export type DomainError =
  | "empty"
  | "too-long"
  | "invalid"
  | "reserved"
  | "platform-domain"
  /** A domain of its own, on a plan that does not include one. */
  | "custom-not-allowed"
  /** A domain of its own on a plan that includes one — not switched on yet. */
  | "custom-coming-soon";

/**
 * Custom domains are not live yet: a plan that includes one is told they are
 * coming soon. Set to `true` to open them up — the plan check above it stays.
 */
export const CUSTOM_DOMAINS_AVAILABLE = false;

/**
 * What the rules need to know that the value alone cannot say.
 *
 * Both are runtime facts — the platform domain comes from the environment, the
 * entitlement from the business's active plan — so they are passed in rather
 * than baked in, which is what lets the same rule run on the server, where both
 * are known, and in the form, where the plan flag is already loaded.
 */
export type DomainContext = {
  platformDomain: string;
  /** `subscriptions.supportsCustomDomain` on the active plan. */
  allowCustomDomain?: boolean;
};

/** Lowercase, strip a scheme, a port, a path and any trailing dot. */
export function normalizeHost(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .split("/")[0]!
    .split(":")[0]!
    .replace(/\.$/, "");
}

/**
 * Validate what a business may save as its `domain`.
 *
 * `platformDomain` is the platform's own host (e.g. `paybackbilling.com`).
 * Anything under it is refused: a business that wants `apex.paybackbilling.com`
 * saves `apex`, and storing the full form would make the two representations
 * ambiguous and let a business squat the platform's own host.
 */
export function checkDomain(
  raw: string,
  platformDomain: string,
  options: { allowCustomDomain?: boolean } = {},
): DomainCheck {
  const value = normalizeHost(raw);

  if (!value) return { ok: false, reason: "empty" };
  if (value.length > 253) return { ok: false, reason: "too-long" };

  const platform = normalizeHost(platformDomain);
  if (platform && (value === platform || value.endsWith(`.${platform}`))) {
    return { ok: false, reason: "platform-domain" };
  }

  // One label → a subdomain of the platform domain.
  if (!value.includes(".")) {
    if (!LABEL.test(value) || value.length > 63) {
      return { ok: false, reason: "invalid" };
    }
    if ((RESERVED_LABELS as readonly string[]).includes(value)) {
      return { ok: false, reason: "reserved" };
    }
    return { ok: true, kind: "subdomain", value };
  }

  // Otherwise a full domain the business owns.
  if (!FULL_DOMAIN.test(value)) return { ok: false, reason: "invalid" };
  if (value.split(".").some((label) => label.length > 63)) {
    return { ok: false, reason: "invalid" };
  }
  // Shape is fine; the plan decides whether it may be used. `undefined` means
  // the caller is checking shape only — the server always passes the real value.
  if (options.allowCustomDomain === false) {
    return { ok: false, reason: "custom-not-allowed" };
  }
  // The plan allows it, but custom domains are not live yet.
  if (!CUSTOM_DOMAINS_AVAILABLE) {
    return { ok: false, reason: "custom-coming-soon" };
  }
  return { ok: true, kind: "custom", value };
}

/** The message for a rejected domain, shared so both sides word it the same. */
export function domainErrorMessage(
  reason: DomainError,
  platformDomain?: string,
): string {
  switch (reason) {
    case "empty":
      return "Enter a subdomain or a domain";
    case "too-long":
      return "Domain is too long";
    case "reserved":
      return "That name is reserved";
    case "platform-domain":
      return platformDomain
        ? `Enter just the label, not the full ${platformDomain} address`
        : "Enter just the label, not the full platform address";
    case "custom-not-allowed":
      return "This plan does not include a custom domain — use a subdomain, or upgrade the plan";
    case "custom-coming-soon":
      return "Custom domains are coming soon — use a subdomain for now";
    default:
      return "Enter a subdomain like `acme`, or a domain like `acme.com`";
  }
}

export type HostResolution =
  /** The platform's own site — no tenant. */
  | { kind: "platform" }
  /** `<label>.<platform domain>` — look up a business by that bare label. */
  | { kind: "subdomain"; domain: string }
  /** A host that is not ours — look up a business by the whole host. */
  | { kind: "custom"; domain: string };

/**
 * Map an incoming Host header to how the tenant should be found.
 *
 * The three cases, in the order they are decided:
 *
 *  1. The platform domain itself, a reserved label under it, `localhost` or a
 *     bare IP → the platform site, no tenant.
 *  2. Anything else under the platform domain → the first label is the
 *     business's stored `domain` (`apex.paybackbilling.com` → `apex`). Deeper
 *     hosts still use the first label, so `a.b.paybackbilling.com` → `a`.
 *  3. Any other host → the business stored that whole host as a custom domain,
 *     so it is matched in full.
 */
export function resolveHost(
  rawHost: string,
  platformDomain: string,
): HostResolution {
  const host = normalizeHost(rawHost);
  const platform = normalizeHost(platformDomain);

  if (!host) return { kind: "platform" };

  // Local and IP hosts are development, never a tenant by name.
  if (
    host === "localhost" ||
    host === platform ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
    host.includes(":")
  ) {
    return { kind: "platform" };
  }

  const underPlatform = Boolean(platform) && host.endsWith(`.${platform}`);
  // `acme.localhost` behaves like a subdomain so local development matches prod.
  const underLocalhost = host.endsWith(".localhost");

  if (underPlatform || underLocalhost) {
    const label = host.split(".")[0]!;
    if (!label || (RESERVED_LABELS as readonly string[]).includes(label)) {
      return { kind: "platform" };
    }
    return { kind: "subdomain", domain: label };
  }

  return { kind: "custom", domain: host };
}

/**
 * The domain rules as a Zod schema, built for a given context.
 *
 * A factory rather than a constant, because two of the rules depend on runtime
 * facts a schema cannot reach on its own: the platform domain (environment) and
 * whether the active plan includes a custom domain (database). Building the
 * schema per call is what lets the *same* rule run in the API and in the form.
 *
 * With no context it validates shape only — which is what the static
 * `createBusinessSchema` uses, since a request body is parsed before the
 * business's plan has been loaded.
 */
export function domainSchema(context: DomainContext = { platformDomain: "" }) {
  return z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(253)
    .superRefine((value, ctx) => {
      const result = checkDomain(value, context.platformDomain, {
        allowCustomDomain: context.allowCustomDomain,
      });
      if (result.ok) return;
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: domainErrorMessage(result.reason, context.platformDomain),
      });
    });
}
