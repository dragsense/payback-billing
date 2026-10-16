import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EPermissionAction,
  EResource,
  resolveSalesSettings,
  type ISalesSettings,
  type TUpdateSalesSettingsData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../../common/activity-logs";
import { BaseSettingsService, PermissionsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import {
  SALES_SETTINGS_PREFIX,
  salesSettingsEntityId,
} from "./sales-settings.scope";

/** The switches a sales document may need turned on, with what to call them. */
const SWITCH_NAMES = {
  clientReceipts: "Client receipts",
  linkedReturns: "Sales returns against an invoice",
  creditControl: "Credit control",
} as const;

export type TSalesSwitch = keyof typeof SWITCH_NAMES;

/**
 * A business's sales switches. Stored in the shared settings table against
 * the business, the way the inventory switches are, and changed only by its
 * admin.
 */
@Injectable()
export class SalesSettingsService implements OnModuleInit {
  private readonly logger = new Logger(SalesSettingsService.name);

  constructor(
    private readonly settings: BaseSettingsService,
    private readonly permissions: PermissionsService,
  ) {}

  async onModuleInit() {
    // Read and update only — the settings are a single block, never created
    // or deleted.
    await this.permissions.ensureResource(EResource.SALES_SETTINGS, {
      actions: [EPermissionAction.READ, EPermissionAction.UPDATE],
    });
    ActivityLogRegistry.register({
      module: "sales-settings",
      endpoints: ["/api/settings/sales"],
      methods: ["PUT"],
    });
  }

  /** Every switch, with "off" for whatever was never set. */
  async get(): Promise<ISalesSettings> {
    const entityId = salesSettingsEntityId();
    if (!entityId) return resolveSalesSettings(null);
    return resolveSalesSettings(
      await this.settings.getSettings(entityId, SALES_SETTINGS_PREFIX),
    );
  }

  /**
   * Throws unless the business has turned this switch on. Only for making or
   * changing a document — reading one made earlier is never refused.
   */
  async requireEnabled(name: TSalesSwitch): Promise<ISalesSettings> {
    const settings = await this.get();
    if (!settings[name]) {
      throw new BadRequestException(
        `${SWITCH_NAMES[name]} is not enabled for this business — turn it on in the sales settings first`,
      );
    }
    return settings;
  }

  async update(input: TUpdateSalesSettingsData): Promise<ISalesSettings> {
    const entityId = salesSettingsEntityId();
    if (!entityId) {
      throw new BadRequestException(
        "Sales settings belong to a business or the platform owner — sign in to one to change them",
      );
    }

    await this.settings.saveSettings(
      entityId,
      { ...input },
      SALES_SETTINGS_PREFIX,
      undefined,
      RequestContext.get("tenantId") ?? null,
    );

    this.logger.log(`Sales settings updated: ${entityId}`);
    return this.get();
  }
}
