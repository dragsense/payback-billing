import { registerAs } from "@nestjs/config";
import { EIntegrationType } from "@payback-billing/contracts";

/**
 * The platform's own seller identity — printed on, and filed for, billings that
 * belong to no tenant (e.g. the subscription invoices the platform raises to
 * businesses). Read from env like the custom-domain DNS settings; there is no
 * database row or endpoint for it.
 */
export type PlatformCompanyConfig = {
  companyName: string | null;
  ntn: string | null;
  /** Sales Tax Registration Number. */
  strn: string | null;
  companyAddress: string | null;
  companyPhoneNumber: string | null;
  companyProvince: string | null;
  companyCountry: string | null;
  email: string | null;
  /** Whether the platform is a registered taxpayer — tax submissions require it. */
  isRegistered: boolean;
  bankNotes: string | null;
  /** Absolute URL of the logo printed on the invoice letterhead. */
  logoUrl: string | null;
};

/** The platform's own credentials for one tax authority. */
export type PlatformIntegrationConfig = {
  /** The authority's API token — nothing is filed without one. */
  token: string | null;
  /** PRA's POS registration number. Unused by FBR. */
  posId: string | null;
};

export type PlatformOwnerConfig = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  company: PlatformCompanyConfig;
  /** The tax authorities enabled for the platform's own billings. */
  integrationTypes: EIntegrationType[];
  /** The platform's credentials per authority. */
  integrations: Record<EIntegrationType, PlatformIntegrationConfig>;
};

/** Trimmed env value, or null when unset/blank. */
function env(name: string): string | null {
  return process.env[name]?.trim() || null;
}

export default registerAs(
  "platformOwner",
  (): PlatformOwnerConfig => ({
    email: process.env.PLATFORM_OWNER_EMAIL || "owner@email.com",
    password: process.env.PLATFORM_OWNER_PASSWORD || "admin123",
    firstName: process.env.PLATFORM_OWNER_FIRST_NAME || "John",
    lastName: process.env.PLATFORM_OWNER_LAST_NAME || "Doe",
    company: {
      companyName: env("PLATFORM_COMPANY_NAME"),
      ntn: env("PLATFORM_COMPANY_NTN"),
      strn: env("PLATFORM_COMPANY_STRN"),
      companyAddress: env("PLATFORM_COMPANY_ADDRESS"),
      companyPhoneNumber: env("PLATFORM_COMPANY_PHONE"),
      companyProvince: env("PLATFORM_COMPANY_PROVINCE"),
      companyCountry: env("PLATFORM_COMPANY_COUNTRY"),
      email: env("PLATFORM_COMPANY_EMAIL"),
      isRegistered:
        (process.env.PLATFORM_COMPANY_IS_REGISTERED ?? "").trim().toLowerCase() ===
        "true",
      bankNotes: env("PLATFORM_COMPANY_BANK_NOTES"),
      logoUrl: env("PLATFORM_COMPANY_LOGO_URL"),
    },
    integrationTypes: (env("PLATFORM_INTEGRATION_TYPES") ?? "")
      .split(",")
      .map((type) => type.trim().toUpperCase())
      .filter((type): type is EIntegrationType =>
        Object.values(EIntegrationType).includes(type as EIntegrationType),
      ),
    integrations: {
      [EIntegrationType.FBR]: {
        token: env("PLATFORM_FBR_TOKEN"),
        posId: null,
      },
      [EIntegrationType.PRA]: {
        token: env("PLATFORM_PRA_TOKEN"),
        posId: env("PLATFORM_PRA_POS_ID"),
      },
    },
  }),
);
