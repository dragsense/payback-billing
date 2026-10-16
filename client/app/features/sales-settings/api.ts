import type {
  IInvoiceSettings,
  TUpdateInvoiceSettingsData,
  ISalesSettings,
  TUpdateSalesSettingsData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class SalesSettingsService extends BaseService<
  ISalesSettings,
  TUpdateSalesSettingsData,
  TUpdateSalesSettingsData
> {
  constructor() {
    super("/settings/sales");
  }

  getCurrent() {
    return this.getSingle<ISalesSettings>();
  }

  update(body: TUpdateSalesSettingsData) {
    return this.put<ISalesSettings>(body);
  }
}

export const salesSettingsService = new SalesSettingsService();

/** Global invoice defaults and numbering — their own endpoint, read back through the sales settings. */
class InvoiceSettingsService extends BaseService<
  IInvoiceSettings,
  TUpdateInvoiceSettingsData,
  TUpdateInvoiceSettingsData
> {
  constructor() {
    super("/settings/invoice");
  }

  update(body: TUpdateInvoiceSettingsData) {
    return this.put<IInvoiceSettings>(body);
  }
}

export const invoiceSettingsService = new InvoiceSettingsService();
