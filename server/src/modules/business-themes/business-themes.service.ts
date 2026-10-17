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
  type IBusinessPortalBrand,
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

  // A business owner reaches only the themes of businesses they own.
  access: (userLevel: number, userId?: string) =>
    userLevel === EUserLevels.SUPER_ADMIN
      ? {
          type: "custom",
          apply: (qb, alias) =>
            qb.andWhere(
              `"${alias}"."businessId" IN (SELECT "id" FROM "businesses" WHERE "userId" = :ownerUserId)`,
              { ownerUserId: userId },
            ),
        }
      : [],
};

type TActor = Pick<UserEntity, "id" | "level" | "tenantId">;

/** Answered in place of a row when a business has no theme saved. */
const NO_THEME: IMessageResponse = {
  message: "No theme has been set for this business",
};

/** The columns that point at an uploaded file. */
const LOGO_COLUMNS = ["logoLightId", "logoDarkId", "faviconId"] as const;

/** Every theme column back to "not set". */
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
    return (await this.findRow(businessId, true)) ?? NO_THEME;
  }

  async update(
    businessId: string,
    input: TUpdateBusinessThemeData,
    actor: TActor,
  ): Promise<IMessageResponse> {
    await this.assertCustomization(businessId);

    const existing = await this.entity.get({ businessId });
    if (existing) {
      await this.entity.update(existing.id, input);
      // A logo that was swapped or removed is no longer used by anything.
      await this.deleteFiles(
        businessId,
        LOGO_COLUMNS.filter(
          (column) =>
            input[column] !== undefined && input[column] !== existing[column],
        ).map((column) => existing[column]),
      );
    } else {
      // No row to scope yet — the business itself must be the caller's.
      await this.assertCanAccess(businessId, actor);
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
    await this.assertCustomization(businessId);

    const existing = await this.entity.get({ businessId });
    if (existing) {
      await this.entity.update(existing.id, EMPTY_THEME);
      await this.deleteFiles(
        businessId,
        LOGO_COLUMNS.map((column) => existing[column]),
      );
    }

    this.logger.log(`Business theme reset: ${businessId}`);
    return { message: "Business theme reset" };
  }

  /**
   * Public, unauthenticated — branding for the business the request's host
   * resolved to, using its name when no theme title or theme row is saved.
   * A lookup failure answers with a message so a broken theme cannot stop the
   * portal from loading.
   */
  async getPortalTheme(
    businessId: string | null,
  ): Promise<IBusinessPortalBrand | IMessageResponse> {
    if (!businessId) return NO_THEME;
    try {
      const [business, theme] = await Promise.all([
        this.businesses.findById(businessId),
        this.findRow(businessId ,true, true),
      ]);
      if (!business) return NO_THEME;
      return {
        title: theme?.title?.trim() || business.name,
        logoLight: theme?.logoLight
          ? { id: theme.logoLight.id, url: theme.logoLight.url }
          : null,
        logoDark: theme?.logoDark
          ? { id: theme.logoDark.id, url: theme.logoDark.url }
          : null,
        favicon: theme?.favicon
          ? { id: theme.favicon.id, url: theme.favicon.url }
          : null,
        primaryColorLight: theme?.primaryColorLight ?? null,
        primaryColorDark: theme?.primaryColorDark ?? null,
        secondaryColorLight: theme?.secondaryColorLight ?? null,
        secondaryColorDark: theme?.secondaryColorDark ?? null,
        fontFamily: theme?.fontFamily ?? null,
        fontUrl: theme?.fontUrl ?? null,
      };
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

  /** `scoped` applies the owner scope; the public portal reads unscoped. */
  private findRow(
    businessId: string,
    scoped = false,
    skipTenantScope = false,
  ): Promise<BusinessThemeEntity | null> {
    return this.entity.get(
      { businessId },
      {
        ...(scoped ? null : { access: [] as [] }),
        skipTenantScope,
        _relations: ["logoLight", "logoDark", "favicon"],
      },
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
        business!.userId === actor.id);
    if (!allowed) throw new NotFoundException("Business not found");
  }
}
