import type {
  IBusinessPortalBrand,
  IBusinessTheme,
  IMessageResponse,
  TUpdateBusinessThemeData,
} from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

/**
 * The read routes answer with the theme row, or with a `{ message }` when the
 * business has no theme saved. This narrows either to the row or `null`.
 */
export function themeOrNull(
  data: IBusinessTheme | IMessageResponse | null | undefined,
): IBusinessTheme | null {
  return data && typeof data === "object" && "id" in data ? data : null;
}

function portalBrandOrNull(
  data: IBusinessPortalBrand | IMessageResponse | null | undefined,
): IBusinessPortalBrand | null {
  return data && typeof data === "object" && "title" in data ? data : null;
}

/** A business's portal theme — `/business-themes`. */
class BusinessThemesService extends BaseService<IBusinessTheme> {
  constructor() {
    super("/business-themes");
  }

  getOne(businessId: string) {
    return this.getSingle<IBusinessTheme | IMessageResponse>(
      undefined,
      `/${businessId}`,
    ).then(themeOrNull);
  }

  update(businessId: string, body: TUpdateBusinessThemeData) {
    return this.patch<IMessageResponse, TUpdateBusinessThemeData>(
      body,
      undefined,
      `/${businessId}`,
    );
  }

  /** Back to the app's own look — every theme column cleared. */
  reset(businessId: string) {
    return this.post<IMessageResponse>({}, undefined, `/${businessId}/reset`);
  }

  /** Public — host business branding, including its name when no theme exists. */
  portal() {
    return this.getSingle<IBusinessPortalBrand | IMessageResponse>(
      undefined,
      "/portal",
    ).then(portalBrandOrNull);
  }
}

export const businessThemesService = new BusinessThemesService();
