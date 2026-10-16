import { registerAs } from "@nestjs/config";
import { EIntegrationType } from "@payback-billing/contracts";

/**
 * The platform's own seller identity — printed on, and filed for, billings that
 * belong to no tenant (e.g. the subscription invoices the platform raises to
 * businesses). Read from env like the custom-domain DNS settings; there is no
 * database row or endpoint for it.
 */
export type PlatformOwnerConfig = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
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
  }),
);
