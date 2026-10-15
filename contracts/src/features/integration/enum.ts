import { ETaxAuthority } from "../billing/enum";

export enum EIntegrationType {
  FBR = ETaxAuthority.FBR,
  PRA = ETaxAuthority.PRA,
}

/** Submit outcome — lives only on billing_integration_statuses, never on billings. */
export enum EIntegrationSubmissionStatus {
  SUBMITTED = "SUBMITTED",
  SKIPPED = "SKIPPED",
  FAILED = "FAILED",
}
