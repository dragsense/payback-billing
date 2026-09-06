import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import {
  billingCustomizationSchema,
  businessCustomizationSchema,
  currencyCustomizationSchema,
  ECustomizationSection,
  EResource,
  limitsCustomizationSchema,
  notificationsCustomizationSchema,
  portalCustomizationSchema,
  themeCustomizationSchema,
  timeCustomizationSchema,
  type ICustomization,
  type IPortalBootstrap,
  type TUpdateCustomizationData,
} from "@payback-billing/contracts";
import { ActivityLogRegistry } from "../../common/activity-logs";
import { BaseBusinessService, BaseSettingsService, PermissionsService } from "../../common/base";
import { BusinessThemesService } from "../business-themes";
import type { BusinessThemeEntity } from "../business-themes/entities";

/** Section key -> settings EAV prefix + schema (defaults + validation). */
const EAV_SECTIONS = {
  [ECustomizationSection.CURRENCY]: currencyCustomizationSchema,
  [ECustomizationSection.TIME]: timeCustomizationSchema,
  [ECustomizationSection.LIMITS]: limitsCustomizationSchema,
  [ECustomizationSection.BUSINESS]: businessCustomizationSchema,
  [ECustomizationSection.BILLING]: billingCustomizationSchema,
  [ECustomizationSection.NOTIFICATIONS]: notificationsCustomizationSchema,
  [ECustomizationSection.THEME]: themeCustomizationSchema,
  [ECustomizationSection.PORTAL]: portalCustomizationSchema,
} as const;

type TEavSection = Exclude<
  ECustomizationSection,
  ECustomizationSection.PRESENTATION
>;

@Injectable()
export class CustomizationService implements OnModuleInit {
  private readonly logger = new Logger(CustomizationService.name);

  constructor(
    private readonly settings: BaseSettingsService,
    private readonly businesses: BaseBusinessService,
    private readonly businessThemes: BusinessThemesService,
    private readonly permissions: PermissionsService,
  ) {}

  async onModuleInit() {
    await this.permissions.ensureResource(EResource.CUSTOMIZATION);
    ActivityLogRegistry.register({
      module: "customization",
      endpoints: ["/api/customization"],
      methods: ["PATCH", "POST"],
    });
  }

  async get(businessId: string): Promise<ICustomization> {
    const business = await this.businesses.get(businessId);
    const raw = business.userId
      ? await this.settings.getSettings(business.userId)
      : {};
    const theme = await this.businessThemes.getByBusinessId(businessId);

    return {
      businessId,
      currency: currencyCustomizationSchema.parse(raw.currency ?? {}),
      time: timeCustomizationSchema.parse(raw.time ?? {}),
      limits: limitsCustomizationSchema.parse(raw.limits ?? {}),
      business: businessCustomizationSchema.parse(raw.business ?? {}),
      billing: billingCustomizationSchema.parse(raw.billing ?? {}),
      notifications: notificationsCustomizationSchema.parse(
        raw.notifications ?? {},
      ),
      theme: themeCustomizationSchema.parse(raw.theme ?? {}),
      portal: portalCustomizationSchema.parse(raw.portal ?? {}),
      presentation: this.toPresentation(theme),
    };
  }

  async update(
    businessId: string,
    input: TUpdateCustomizationData,
  ): Promise<ICustomization> {
    const business = await this.businesses.get(businessId);
    const { presentation, ...sections } = input;

    if (business.userId) {
      for (const key of Object.keys(EAV_SECTIONS) as TEavSection[]) {
        const data = sections[key];
        if (data) {
          await this.settings.saveSettings(business.userId, data, key);
        }
      }
    }

    if (presentation) {
      await this.businessThemes.upsertForBusiness(businessId, presentation);
    }

    this.logger.log(`Customization updated: ${businessId}`);
    return this.get(businessId);
  }

  /** Reset one section back to its typed defaults. */
  async resetSection(
    businessId: string,
    section: ECustomizationSection,
  ): Promise<ICustomization> {
    const business = await this.businesses.get(businessId);

    if (section === ECustomizationSection.PRESENTATION) {
      await this.businessThemes.resetForBusiness(businessId);
    } else if (business.userId) {
      const keys = Object.keys(EAV_SECTIONS[section].shape);
      for (const key of keys) {
        await this.settings.deleteSetting(business.userId, `${section}.${key}`);
      }
    }

    this.logger.log(`Customization section reset: ${businessId}/${section}`);
    return this.get(businessId);
  }

  /**
   * Public, unauthenticated — resolved business only (from subdomain via
   * `TenantGuard`). Never includes billing/limits/notifications/business
   * contact data. Missing or invalid customization falls back to defaults.
   */
  async getPortalBootstrap(businessId: string | null): Promise<IPortalBootstrap> {
    const fallback: IPortalBootstrap = {
      businessId: null,
      documentTitle: null,
      sidebarTitle: null,
      sidebarSubtitle: null,
      navigationLabels: null,
      hiddenNavigationKeys: null,
      theme: null,
      logoLightUrl: null,
      logoDarkUrl: null,
      faviconUrl: null,
      primaryColorLight: null,
      primaryColorDark: null,
      secondaryColorLight: null,
      secondaryColorDark: null,
      fontFamily: null,
      fontUrl: null,
    };
    if (!businessId) return fallback;

    try {
      const business = await this.businesses.findById(businessId);
      if (!business) return fallback;

      const theme = await this.businessThemes.getByBusinessId(businessId);
      const raw = business.userId
        ? await this.settings.getSettings(business.userId)
        : {};
      const portal = portalCustomizationSchema.parse(raw.portal ?? {});
      const themePref = themeCustomizationSchema.parse(raw.theme ?? {});
      const presentation = this.toPresentation(theme);

      return {
        businessId,
        documentTitle: presentation.title,
        sidebarTitle: portal.sidebarTitle,
        sidebarSubtitle: portal.sidebarSubtitle,
        navigationLabels: portal.navigationLabels,
        hiddenNavigationKeys: portal.hiddenNavigationKeys,
        theme: themePref.theme,
        logoLightUrl: presentation.logoLightUrl,
        logoDarkUrl: presentation.logoDarkUrl,
        faviconUrl: presentation.faviconUrl,
        primaryColorLight: presentation.primaryColorLight,
        primaryColorDark: presentation.primaryColorDark,
        secondaryColorLight: presentation.secondaryColorLight,
        secondaryColorDark: presentation.secondaryColorDark,
        fontFamily: presentation.fontFamily,
        fontUrl: presentation.fontUrl,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Portal bootstrap failed for ${businessId}, falling back to defaults: ${message}`,
      );
      return { ...fallback, businessId };
    }
  }

  private toPresentation(theme: BusinessThemeEntity | null) {
    return {
      title: theme?.title ?? null,
      logoLightId: theme?.logoLightId ?? null,
      logoLightUrl: theme?.logoLight?.url ?? null,
      logoDarkId: theme?.logoDarkId ?? null,
      logoDarkUrl: theme?.logoDark?.url ?? null,
      faviconId: theme?.faviconId ?? null,
      faviconUrl: theme?.favicon?.url ?? null,
      primaryColorLight: theme?.primaryColorLight ?? null,
      primaryColorDark: theme?.primaryColorDark ?? null,
      secondaryColorLight: theme?.secondaryColorLight ?? null,
      secondaryColorDark: theme?.secondaryColorDark ?? null,
      fontFamily: theme?.fontFamily ?? null,
      fontUrl: theme?.fontUrl ?? null,
    };
  }
}
