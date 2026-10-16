import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  EPermissionAction,
  EPermissionExtraAction,
  EResource,
  type IInventorySettings,
  type TUpdateInventorySettingsData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../../common/activity-logs";
import { BaseSettingsService, PermissionsService } from "../../../common/base";
import { RequestContext } from "../../../common/context";
import { permissionNamesAllow } from "../../../common/roles";
import { WarehousesService } from "../../warehouses";
import {
  INVENTORY_SETTINGS_PREFIX,
  inventorySettingsEntityId,
  readInventorySettings,
} from "./inventory-settings.scope";

/**
 * A business's inventory switches. Stored in the shared settings table, the
 * way invoice numbering is — but against the business rather than a user, and
 * changed only by its admin.
 */
@Injectable()
export class InventorySettingsService implements OnModuleInit {
  private readonly logger = new Logger(InventorySettingsService.name);

  constructor(
    private readonly settings: BaseSettingsService,
    private readonly permissions: PermissionsService,
    private readonly warehouses: WarehousesService,
  ) {}

  async onModuleInit() {
    // Read and update only — the settings are a single block, never created
    // or deleted.
    await this.permissions.ensureResource(EResource.INVENTORY_SETTINGS, {
      actions: [EPermissionAction.READ, EPermissionAction.UPDATE],
    });
    ActivityLogRegistry.register({
      module: "inventory-settings",
      endpoints: ["/api/settings/inventory"],
      methods: ["PUT"],
    });
  }

  /** Every switch, with "off" for whatever was never set. */
  get(): Promise<IInventorySettings> {
    return readInventorySettings(this.settings);
  }

  /** Throws unless the business has turned inventory on. */
  async requireEnabled(): Promise<IInventorySettings> {
    const settings = await this.get();
    if (!settings.inventoryEnabled) {
      throw new BadRequestException(
        "Inventory is not enabled for this business — turn it on in the inventory settings first",
      );
    }
    return settings;
  }

  /**
   * Whether the signed-in user may see what stock cost — `products:view_cost`
   * (or `manage` on products, or the wildcard an admin has).
   */
  async canViewCost(): Promise<boolean> {
    const userId = RequestContext.get("userId");
    const level = RequestContext.get("userLevel");
    if (!userId || level === undefined) return false;
    const names = await this.permissions.resolveForUser({ id: userId, level });
    return permissionNamesAllow(
      names,
      EResource.PRODUCTS,
      EPermissionExtraAction.VIEW_COST,
    );
  }

  async update(
    input: TUpdateInventorySettingsData,
  ): Promise<IInventorySettings> {
    const entityId = inventorySettingsEntityId();
    if (!entityId) {
      throw new BadRequestException(
        "Inventory settings belong to a business — sign in to one to change them",
      );
    }

    const current = await this.get();
    const patch: Record<string, unknown> = { ...input };

    // The first time inventory is switched on: stamp the moment — invoices
    // before it stay independent of stock — and give the business somewhere
    // to keep that stock. Switching it off and on again keeps the first date.
    if (input.inventoryEnabled === true && !current.enabledAt) {
      patch.enabledAt = new Date().toISOString();
    }

    await this.settings.saveSettings(
      entityId,
      patch,
      INVENTORY_SETTINGS_PREFIX,
      undefined,
      RequestContext.get("tenantId") ?? null,
    );
    if (input.inventoryEnabled === true) {
      await this.warehouses.ensureDefault();
    }

    this.logger.log(`Inventory settings updated: ${entityId}`);
    return this.get();
  }
}
