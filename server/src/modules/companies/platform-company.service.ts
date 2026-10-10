import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { PlatformCompanyConfig, PlatformOwnerConfig } from "../../config";

/**
 * The platform owner's company, read from env (`PLATFORM_COMPANY_*`).
 *
 * Used as the seller wherever a billing has no tenant — the platform itself is
 * the issuer then, and it has no `business_company` row to look up. No endpoint
 * exposes it; invoices and tax submissions call it directly.
 */
@Injectable()
export class PlatformCompanyService {
  constructor(private readonly config: ConfigService) {}

  /** The configured company, or null when neither a name nor an NTN is set. */
  get(): PlatformCompanyConfig | null {
    const company =
      this.config.get<PlatformOwnerConfig>("platformOwner")?.company ?? null;
    if (!company || (!company.companyName && !company.ntn)) return null;
    return company;
  }
}
