import { useEffect, useState } from "react";
import {
  ETheme,
  type ICustomization,
  type TUpdateCustomizationData,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { FileUpload } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

type LogoKey = "logoLightId" | "logoDarkId" | "faviconId";
type Draft = {
  title: string;
  sidebarTitle: string;
  sidebarSubtitle: string;
  theme: ETheme;
  primaryColorLight: string;
  primaryColorDark: string;
  secondaryColorLight: string;
  secondaryColorDark: string;
  fontFamily: string;
  fontUrl: string;
  logoLightId: string | null;
  logoDarkId: string | null;
  faviconId: string | null;
};

const LOGO_URL_KEY: Record<LogoKey, "logoLightUrl" | "logoDarkUrl" | "faviconUrl"> = {
  logoLightId: "logoLightUrl",
  logoDarkId: "logoDarkUrl",
  faviconId: "faviconUrl",
};

const COLOR_FIELDS = [
  "primaryColorLight",
  "primaryColorDark",
  "secondaryColorLight",
  "secondaryColorDark",
] as const;

function toDraft(c: ICustomization): Draft {
  const p = c.presentation;
  return {
    title: p.title ?? "",
    sidebarTitle: c.portal.sidebarTitle ?? "",
    sidebarSubtitle: c.portal.sidebarSubtitle ?? "",
    theme: c.theme.theme,
    primaryColorLight: p.primaryColorLight ?? "",
    primaryColorDark: p.primaryColorDark ?? "",
    secondaryColorLight: p.secondaryColorLight ?? "",
    secondaryColorDark: p.secondaryColorDark ?? "",
    fontFamily: p.fontFamily ?? "",
    fontUrl: p.fontUrl ?? "",
    logoLightId: p.logoLightId,
    logoDarkId: p.logoDarkId,
    faviconId: p.faviconId,
  };
}

const nullable = (value: string) => (value.trim() ? value.trim() : null);

/**
 * The business's portal branding (Payback business theme): colours, font,
 * logos, titles and default theme. Logos upload through files' `uploadFile`
 * op picked into the page store.
 */
export function BrandingForm({
  data,
  isPending,
  isError,
  error,
  params,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const update = useOp(store, "updateBranding");
  const upload = useOp(store, "uploadFile");
  const customization = data as ICustomization | null | undefined;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [previews, setPreviews] = useState<Partial<Record<LogoKey, string>>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (customization) setDraft(toDraft(customization));
  }, [customization]);

  if (update.kind !== "mutation" || upload.kind !== "mutation") return null;
  if (isPending && !draft) {
    return <p className="text-sm text-muted-foreground">{t("branding.loading")}</p>;
  }
  if (isError || !draft || !customization) {
    return (
      <p className="text-sm text-destructive">
        {isError && error instanceof Error ? error.message : t("branding.loadFailed")}
      </p>
    );
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setSaved(false);
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const onLogo = async (key: LogoKey, file: File | null) => {
    if (!file) {
      set(key, null);
      setPreviews((p) => ({ ...p, [key]: undefined }));
      return;
    }
    const result = (await upload.run({ file, folder: "branding" })) as {
      id: string;
      url: string;
    };
    set(key, result.id);
    setPreviews((p) => ({ ...p, [key]: result.url }));
  };

  const save = async () => {
    const body: TUpdateCustomizationData = {
      theme: { theme: draft.theme },
      portal: {
        sidebarTitle: nullable(draft.sidebarTitle),
        sidebarSubtitle: nullable(draft.sidebarSubtitle),
      },
      presentation: {
        title: nullable(draft.title),
        primaryColorLight: nullable(draft.primaryColorLight),
        primaryColorDark: nullable(draft.primaryColorDark),
        secondaryColorLight: nullable(draft.secondaryColorLight),
        secondaryColorDark: nullable(draft.secondaryColorDark),
        fontFamily: nullable(draft.fontFamily),
        fontUrl: nullable(draft.fontUrl),
        logoLightId: draft.logoLightId,
        logoDarkId: draft.logoDarkId,
        faviconId: draft.faviconId,
      },
    };
    await update.run({ businessId: params.businessId, ...body });
    setSaved(true);
  };

  const logoValue = (key: LogoKey) => {
    const url = previews[key] ?? customization.presentation[LOGO_URL_KEY[key]];
    return draft[key] && url
      ? ({ url, name: key, mimeType: "image/*" } as never)
      : null;
  };

  const text = (key: "title" | "sidebarTitle" | "sidebarSubtitle" | "fontFamily" | "fontUrl") => (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium">{t(`branding.fields.${key}`)}</span>
      <Input value={draft[key]} onChange={(e) => set(key, e.target.value)} />
    </label>
  );

  return (
    <div className="grid gap-6">
      <CardPanel title={t("branding.sections.identity")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("title")}
          {text("sidebarTitle")}
          {text("sidebarSubtitle")}
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">{t("branding.fields.theme")}</span>
            <select
              className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm"
              value={draft.theme}
              onChange={(e) => set("theme", e.target.value as ETheme)}
            >
              {Object.values(ETheme).map((mode) => (
                <option key={mode} value={mode}>
                  {t(`branding.themes.${mode}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </CardPanel>

      <CardPanel title={t("branding.sections.logos")}>
        <div className="grid gap-4 sm:grid-cols-3">
          {(["logoLightId", "logoDarkId", "faviconId"] as const).map((key) => (
            <div key={key} className="grid gap-1.5 text-sm">
              <span className="font-medium">{t(`branding.fields.${key}`)}</span>
              <FileUpload
                value={logoValue(key)}
                acceptedTypes={["image/png", "image/jpeg", "image/svg+xml", "image/webp", "image/x-icon"]}
                maxSizeInMB={2}
                disabled={upload.isPending}
                onChange={(file) => void onLogo(key, file).catch(() => {})}
              />
            </div>
          ))}
        </div>
      </CardPanel>

      <CardPanel title={t("branding.sections.colors")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {COLOR_FIELDS.map((key) => (
            <label key={key} className="grid gap-1.5 text-sm">
              <span className="font-medium">{t(`branding.fields.${key}`)}</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-f]{6}$/i.test(draft[key]) ? draft[key] : "#3366ff"}
                  onChange={(e) => set(key, e.target.value)}
                />
                <Input
                  value={draft[key]}
                  placeholder="#3366ff"
                  onChange={(e) => set(key, e.target.value)}
                />
              </div>
            </label>
          ))}
          {text("fontFamily")}
          {text("fontUrl")}
        </div>
      </CardPanel>

      <div className="flex items-center justify-end gap-3">
        {saved ? (
          <span className="text-sm text-muted-foreground">{t("branding.saved")}</span>
        ) : null}
        {update.isError ? (
          <span className="text-sm text-destructive">
            {update.error?.message ?? t("branding.saveFailed")}
          </span>
        ) : null}
        <Button type="button" disabled={update.isPending} onClick={() => void save().catch(() => {})}>
          {update.isPending ? t("branding.saving") : t("branding.save")}
        </Button>
      </div>
    </div>
  );
}
