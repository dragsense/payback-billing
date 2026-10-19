import { ETaxAuthority } from "../billing/enum";

export enum EIntegrationType {
  FBR = ETaxAuthority.FBR,
  PRA = ETaxAuthority.PRA,
}

/** Submit outcome — lives only on billing_tax_filings, never on billings. */
export enum EIntegrationSubmissionStatus {
  SUBMITTED = "SUBMITTED",
  SKIPPED = "SKIPPED",
  FAILED = "FAILED",
}

/**
 * Which of an authority's accounts a filing goes to: its sandbox
 * account, to try an invoice out, or the live one. Each has its own token and
 * its own result on the filing row; only a production filing counts as filed.
 */
export enum EIntegrationEnvironment {
  SANDBOX = "SANDBOX",
  PRODUCTION = "PRODUCTION",
}

/**
 * What a send does: only have the authority check the invoice (sandbox only,
 * and only where the authority offers a check), or check and file it.
 */
export enum EIntegrationSendAction {
  VERIFY = "VERIFY",
  SUBMIT = "SUBMIT",
}
