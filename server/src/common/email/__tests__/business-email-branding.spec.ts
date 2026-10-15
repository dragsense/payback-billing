import { describe, expect, it } from "vitest";
import { resolveBusinessAppUrl } from "../business-email-branding.service";

describe("resolveBusinessAppUrl", () => {
  const appUrl = "https://app.paybackbilling.com/app";

  it("uses the business subdomain on the platform domain", () => {
    expect(resolveBusinessAppUrl(appUrl, "acme", "paybackbilling.com")).toBe(
      "https://acme.paybackbilling.com/app",
    );
  });

  it("uses a full custom domain as-is", () => {
    expect(
      resolveBusinessAppUrl(appUrl, "billing.acme.com", "paybackbilling.com"),
    ).toBe("https://billing.acme.com/app");
  });

  it("keeps the configured app URL when the business has no domain", () => {
    expect(resolveBusinessAppUrl(appUrl, null, "paybackbilling.com")).toBe(
      appUrl,
    );
  });
});
