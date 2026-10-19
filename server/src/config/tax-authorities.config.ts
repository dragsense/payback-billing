import { registerAs } from "@nestjs/config";

import {
  EIntegrationEnvironment,
  EIntegrationType,
} from "@payback-billing/contracts";

/**
 * One tax authority's endpoints. Every URL comes from the env with no
 * built-in default; a missing one is null, and only a send that needs it
 * fails — with an error naming the env variable.
 */
export type TaxAuthorityEndpoints = {
  /** Where an invoice is posted — the sandbox account and the live one. */
  postApi: Record<EIntegrationEnvironment, TaxAuthorityUrl>;
  /**
   * Checks an invoice without posting it — always the sandbox URL, used
   * before every submission. Null for an authority that offers no check.
   */
  validateApi: TaxAuthorityUrl | null;
  /** The public page an invoice is verified on — printed as its QR code. */
  verifyUrl: string | null;
};

/** A URL read from the env, with the variable's name for the error. */
export type TaxAuthorityUrl = { env: string; url: string | null };

/**
 * Where invoices are filed with the tax authorities. Which account is used is
 * chosen per send, and each has its own token on the integration.
 */
export type TaxAuthoritiesConfig = {
  /**
   * Only the real production server may file for real — set by
   * `TAX_PRODUCTION_ENABLED=true` in its env alone. Everywhere else can send
   * to the sandbox only.
   */
  productionAllowed: boolean;
  authorities: Record<EIntegrationType, TaxAuthorityEndpoints>;
};

const fromEnv = (env: string): TaxAuthorityUrl => ({
  env,
  url: process.env[env]?.trim() || null,
});

export default registerAs("taxAuthorities", (): TaxAuthoritiesConfig => {
  // PRA posts the sandbox and the live account to the same URL; the token
  // decides which one an invoice lands in.
  const praPostApi = fromEnv("PRA_POST_API");
  return {
    productionAllowed: process.env.TAX_PRODUCTION_ENABLED === "true",
    authorities: {
      [EIntegrationType.FBR]: {
        postApi: {
          [EIntegrationEnvironment.SANDBOX]: fromEnv("FBR_SANDBOX_POST_API"),
          [EIntegrationEnvironment.PRODUCTION]: fromEnv("FBR_POST_API"),
        },
        validateApi: fromEnv("FBR_SANDBOX_VALIDATE_API"),
        verifyUrl: null,
      },
      [EIntegrationType.PRA]: {
        postApi: {
          [EIntegrationEnvironment.SANDBOX]: praPostApi,
          [EIntegrationEnvironment.PRODUCTION]: praPostApi,
        },
        // PRA publishes no validate API — only posting.
        validateApi: null,
        verifyUrl: process.env.PRA_VERIFY_URL?.trim() || null,
      },
    },
  };
});
