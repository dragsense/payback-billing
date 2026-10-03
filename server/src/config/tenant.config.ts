import { registerAs } from "@nestjs/config";
import { EAppMode, EDbMode } from "@payback-billing/contracts";

export type TenantConfig = {
  appMode: EAppMode;
  dbMode: EDbMode;
  /** Host labels that are not business subdomains. */
  reservedSubdomains: string[];
  /**
   * The platform's own host, e.g. `paybackbilling.com`. A business gets a free
   * label under it (`apex.paybackbilling.com`) and may never save a domain under
   * it — that would let it squat the platform's own host.
   */
  platformDomain: string;
  /** What a business must add at its DNS provider to point its own domain here. */
  customDomain: {
    aRecord: string | null;
    cname: string | null;
    nameservers: string[];
  };
};

function parseAppMode(raw?: string): EAppMode {
  const value = (raw ?? EAppMode.SINGLE_USER).toLowerCase();
  if (Object.values(EAppMode).includes(value as EAppMode)) {
    return value as EAppMode;
  }
  return EAppMode.SINGLE_USER;
}

function parseDbMode(raw?: string): EDbMode {
  const value = (raw ?? EDbMode.SINGLE).toLowerCase();
  if (Object.values(EDbMode).includes(value as EDbMode)) {
    return value as EDbMode;
  }
  return EDbMode.SINGLE;
}

export default registerAs(
  "tenant",
  (): TenantConfig => ({
    appMode: parseAppMode(process.env.APP_MODE),
    dbMode: parseDbMode(process.env.DB_MODE),
    reservedSubdomains: (
      process.env.RESERVED_SUBDOMAINS ??
      "www,api,app,admin,staging,testing,dev,inbox,server,impersonate"
    )
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    platformDomain: (process.env.PLATFORM_DOMAIN ?? "localhost")
      .trim()
      .toLowerCase(),
    customDomain: {
      aRecord: process.env.CUSTOM_DOMAIN_A_RECORD?.trim() || null,
      cname: process.env.CUSTOM_DOMAIN_CNAME?.trim() || null,
      nameservers: (process.env.CUSTOM_DOMAIN_NAMESERVERS ?? "")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
    },
  }),
);
