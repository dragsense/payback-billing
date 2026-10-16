import { BadRequestException, Injectable, OnModuleInit } from "@nestjs/common";
import type {
  IInvoiceSettings,
  TUpdateInvoiceSettingsData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../../common/activity-logs";
import { BaseSettingsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import {
  SALES_SETTINGS_PREFIX,
  salesSettingsEntityId,
} from "../sales/sales-settings.scope";
import { SalesSettingsService } from "../sales/sales-settings.service";

/**
 * Global invoice defaults and invoice numbering. Kept under the same
 * `sales.*` keys they were always stored in — only the endpoint is their own.
 */
@Injectable()
export class InvoiceSettingsService implements OnModuleInit {
  constructor(
    private readonly settings: BaseSettingsService,
    private readonly salesSettings: SalesSettingsService,
  ) {}

  onModuleInit() {
    ActivityLogRegistry.register({
      module: "invoice-settings",
      endpoints: ["/api/settings/invoice"],
      methods: ["PUT"],
    });
  }

  async get(): Promise<IInvoiceSettings> {
    const { globalInvoiceSettings, invoiceNumbering } =
      await this.salesSettings.get();
    return { globalInvoiceSettings, invoiceNumbering };
  }

  async update(input: TUpdateInvoiceSettingsData): Promise<IInvoiceSettings> {
    const entityId = salesSettingsEntityId();
    if (!entityId) {
      throw new BadRequestException(
        "Invoice settings belong to a business or the platform owner — sign in to one to change them",
      );
    }
    await this.settings.saveSettings(
      entityId,
      { ...input },
      SALES_SETTINGS_PREFIX,
      undefined,
      RequestContext.get("tenantId") ?? null,
    );
    return this.get();
  }
}
