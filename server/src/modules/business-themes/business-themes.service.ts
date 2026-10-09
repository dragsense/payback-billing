import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import {
  EResource,
  ESubscriptionFeatures,
  EUserLevels,
  type IMessageResponse,
  type TUpdateBusinessThemeData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import {
  BaseBusinessService,
  PermissionsService,
  type UserEntity,
} from "../../common/base";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import { FileUploadService } from "../../common/file-upload";
import type { EntityQueryConfig } from "../../common/query";
import { BusinessSubscriptionsService } from "../business-subscriptions";
import { BusinessThemeEntity } from "./entities";

export const BUSINESS_THEME_QUERY: EntityQueryConfig = {
  alias: "businessTheme",
  searchable: ["title"],
  sortable: ["createdAt", "updatedAt"],
  defaultSort: { field: "createdAt", order: "DESC" },
  // Keyed by `businessId`, and usually saved from the main domain, where there
  // is no tenant to stamp. Scoping by tenant would hide the row on the
  // business's own host — the one place it is needed.
  skipTenantScope: true,
};

type TActor = Pick<UserEntity, "id" | "level" | "tenantId">;

/** Answered in place of a row when a business has no theme saved. */
const NO_THEME: IMessageResponse = {
  message: "No theme has been set for this business",
};

/** The columns that point at an uploaded file. */
const LOGO_COLUMNS = ["logoLightId", "logoDarkId", "faviconId"] as const;

/** Every column back to "not set" — the portal falls back to the app's own look. */
const EMPTY_THEME = {
  title: null,
  logoLightId: null,
  logoDarkId: null,
  faviconId: null,
  primaryColorLight: null,
  primaryColorDark: null,
  secondaryColorLight: null,
  secondaryColorDark: null,
  fontFamily: null,
  fontUrl: null,
};

/**
 * A business's portal theme — its `business_themes` row and nothing else.
 *
 * Per-user preferences (currency, time, the light/dark choice) are settings of
 * the user and live in user settings; they are not a property of the business
 * and are not stored or served here.
 */
@Injectable()
export class BusinessThemesService implements OnModuleInit {
  private readonly logger = new Logger(BusinessThemesService.name);
  private readonly entity: IBoundEntityService<BusinessThemeEntity>;

  constructor(
    private readonly entityService: EntityService,
    private readonly businesses: BaseBusinessService,
    private readonly businessSubscriptions: BusinessSubscriptionsService,
    private readonly permissions: PermissionsService,
    private readonly files: FileUploadService,
  ) {
    this.entity = this.entityService.bind(BusinessThemeEntity, BUSINESS_THEME_QUERY);
  }

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.CUSTOMIZATION);
    ActivityLogRegistry.register({
      module: "business-themes",
      endpoints: ["/api/business-themes"],
      methods: ["PATCH", "POST"],
    });
  }

  /** The stored row with its logo files — a message until a theme is saved. */
  async get(
    businessId: string,
    actor: TActor,
  ): Promise<BusinessThemeEntity | IMessageResponse> {
    await this.assertCanAccess(businessId, actor);
    return (await this.findRow(businessId)) ?? NO_THEME;
  }

  async update(
    businessId: string,
    input: TUpdateBusinessThemeData,
    actor: TActor,
  ): Promise<IMessageResponse> {
    await this.assertCanAccess(businessId, actor);
    await this.assertCustomization(businessId);

    const existing = await this.entity.get({ businessId }, { access: [] });
    if (existing) {
      await this.entity.update(existing.id, input, undefined, { access: [] });
      // A logo that was swapped or removed is no longer used by anything.
      await this.deleteFiles(
        businessId,
        LOGO_COLUMNS.filter(
          (column) =>
            input[column] !== undefined && input[column] !== existing[column],
        ).map((column) => existing[column]),
      );
    } else {
      await this.entity.create({ businessId, ...input });
    }

    this.logger.log(`Business theme updated: ${businessId}`);
    return { message: "Business theme updated" };
  }

  /**
   * Back to the app's own look — the row stays, every column is cleared, and
   * the uploaded logos and favicon are deleted with it.
   */
  async reset(businessId: string, actor: TActor): Promise<IMessageResponse> {
    await this.assertCanAccess(businessId, actor);
    await this.assertCustomization(businessId);

    const existing = await this.entity.get({ businessId }, { access: [] });
    if (existing) {
      await this.entity.update(existing.id, EMPTY_THEME, undefined, {
        access: [],
      });
      await this.deleteFiles(
        businessId,
        LOGO_COLUMNS.map((column) => existing[column]),
      );
    }

    this.logger.log(`Business theme reset: ${businessId}`);
    return { message: "Business theme reset" };
  }

  /**
   * Public, unauthenticated — the theme row of the business the request's
   * host resolved to (via `TenantGuard`), or a message when there is no
   * business or no theme. A lookup failure answers the same way: a broken
   * theme must never stop the portal from loading.
   */
  async getPortalTheme(
    businessId: string | null,
  ): Promise<BusinessThemeEntity | IMessageResponse> {
    if (!businessId) return NO_THEME;
    try {
      return (await this.findRow(businessId)) ?? NO_THEME;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Portal theme failed for ${businessId}, falling back to none: ${message}`,
      );
      return NO_THEME;
    }
  }

  /**
   * Remove uploads the theme has let go of — the record and the stored file.
   * Runs after the theme is saved and never fails it: a file that will not
   * delete is left behind and logged, not turned into a failed save.
   */
  private async deleteFiles(
    businessId: string,
    ids: (string | null)[],
  ): Promise<void> {
    for (const id of new Set(ids.filter((id): id is string => Boolean(id)))) {
      try {
        await this.files.deleteFile(id, {
          allowSystemFolder: true,
          unscoped: true,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `Theme file ${id} of business ${businessId} was not deleted: ${message}`,
        );
      }
    }
  }

  private findRow(businessId: string): Promise<BusinessThemeEntity | null> {
    return this.entity.get(
      { businessId },
      { access: [], _relations: ["logoLight", "logoDark", "favicon"] },
    );
  }

  /**
   * The *business being themed* must have the customization feature — from
   * its plan or from its own feature overrides. Checked against the target
   * business rather than the caller, so it holds for the platform owner too.
   */
  private async assertCustomization(businessId: string): Promise<void> {
    const features =
      await this.businessSubscriptions.getSubscriptionFeatures(businessId);
    if (features.includes(ESubscriptionFeatures.CUSTOMIZATION)) return;
    throw new ForbiddenException({
      statusCode: 403,
      code: "FEATURE_NOT_IN_PLAN",
      features: [ESubscriptionFeatures.CUSTOMIZATION],
      message:
        "This business's plan does not include customization. Add it to the plan or to the business's features first.",
    });
  }

  /**
   * The platform owner may theme any business; a business owner only one they
   * own; anyone inside a business only their own. Anything else is reported as
   * missing rather than confirming the business exists.
   */
  private async assertCanAccess(businessId: string, actor: TActor): Promise<void> {
    const business = await this.businesses.findById(businessId);
    const allowed =
      Boolean(business) &&
      (actor.level === EUserLevels.PLATFORM_OWNER ||
        (actor.level === EUserLevels.SUPER_ADMIN
          ? business!.userId === actor.id
          : Boolean(actor.tenantId) && business!.tenantId === actor.tenantId));
    if (!allowed) throw new NotFoundException("Business not found");
  }
}
