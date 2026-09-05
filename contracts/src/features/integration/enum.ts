export enum EIntegrationType {
  FBR = "FBR",
  PRA = "PRA",
}

/** Submit outcome — lives only on billing_integration_statuses, never on billings. */
export enum EIntegrationSubmissionStatus {
  SUBMITTED = "SUBMITTED",
  SKIPPED = "SKIPPED",
  FAILED = "FAILED",
}
