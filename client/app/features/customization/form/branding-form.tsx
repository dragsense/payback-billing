import { useEffect, useState } from "react";
import {
  FONT_OPTIONS,
  type IBusinessTheme,
  type TUpdateBusinessThemeData,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { FileUpload } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

type LogoKey = "logoLightId" | "logoDarkId" | "faviconId";
type Draft = {
  title: string;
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

/** Each logo id column and the joined file it points at. */
const LOGO_FILE: Record<LogoKey, "logoLight" | "logoDark" | "favicon"> = {
  logoLightId: "logoLight",
  logoDarkId: "logoDark",
  faviconId: "favicon",
};

const COLOR_FIELDS = [
  "primaryColorLight",
  "primaryColorDark",
  "secondaryColorLight",
  "secondaryColorDark",
] as const;

/** A business with no theme row yet starts from an empty form. */
function toDraft(p: IBusinessTheme | null): Draft {
  return {
    title: p?.title ?? "",
    primaryColorLight: p?.primaryColorLight ?? "",
    primaryColorDark: p?.primaryColorDark ?? "",
    secondaryColorLight: p?.secondaryColorLight ?? "",
    secondaryColorDark: p?.secondaryColorDark ?? "",
    fontFamily: p?.fontFamily ?? "",
    fontUrl: p?.fontUrl ?? "",
    logoLightId: p?.logoLightId ?? null,
    logoDarkId: p?.logoDarkId ?? null,
    faviconId: p?.faviconId ?? null,
  };
}

/** The select cannot hold an empty value — this stands for "no font chosen". */
const DEFAULT_FONT = "__default";

const nullable =(value: string) => (value.trim() ? value.trim() : null);

/**
 * The business's portal theme (Payback business theme): title, colours, font
 * and logos. Logos upload through files' `uploadFile` op picked into the page
 * store. Whether the business may be themed is the server's call: a save for
 * a business without the customization feature comes back as an error here.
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
  const reset = useOp(store, "resetBranding");
  const upload = useOp(store, "uploadFile");
  // Null when no theme is saved yet — the form then starts empty.
  const customization = (data as IBusinessTheme | null | undefined) || null;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [previews, setPreviews] = useState<Partial<Record<LogoKey, string>>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isPending && !isError) setDraft(toDraft(customization));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customization, isPending, isError]);

  if (
    update.kind !== "mutation" ||
    reset.kind !== "mutation" ||
    upload.kind !== "mutation"
  ) {
    return null;
  }
  if (isPending && !draft) {
    return <p className="text-sm text-muted-foreground">{t("branding.loading")}</p>;
  }
  if (isError || !draft) {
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
    const body: TUpdateBusinessThemeData = {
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
    };
    await update.run({ businessId: params.businessId, ...body });
    setSaved(true);
  };

  const logoValue = (key: LogoKey) => {
    const url = previews[key] ?? customization?.[LOGO_FILE[key]]?.url;
    return draft[key] && url
      ? ({ url, name: key, mimeType: "image/*" } as never)
      : null;
  };

  // A font saved before the list existed stays selectable rather than vanishing.
  const fonts = FONT_OPTIONS.some((font) => font.family === draft.fontFamily)
    ? FONT_OPTIONS
    : draft.fontFamily
      ? [
          { name: draft.fontFamily, family: draft.fontFamily, url: draft.fontUrl },
          ...FONT_OPTIONS,
        ]
      : FONT_OPTIONS;

  /** Picking a font sets its family and its Google Fonts stylesheet together. */
  const onFont = (family: string) => {
    const font = fonts.find((option) => option.family === family);
    setSaved(false);
    setDraft((prev) =>
      prev
        ? { ...prev, fontFamily: font?.family ?? "", fontUrl: font?.url ?? "" }
        : prev,
    );
  };

  const onReset = async () => {
    await reset.run({ businessId: params.businessId });
    setPreviews({});
    setSaved(false);
  };

  const busy = update.isPending || reset.isPending;

  const text = (key: "title") => (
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
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">{t("branding.fields.fontFamily")}</span>
            <Select value={draft.fontFamily || DEFAULT_FONT} onValueChange={onFont}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={DEFAULT_FONT}>{t("branding.defaultFont")}</SelectItem>
                {fonts.map((font) => (
                  <SelectItem key={font.family} value={font.family}>
                    {font.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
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
        {reset.isError ? (
          <span className="text-sm text-destructive">
            {reset.error?.message ?? t("branding.saveFailed")}
          </span>
        ) : null}
        {/* Nothing to reset until a theme has been saved. */}
        <Button
          type="button"
          variant="outline"
          disabled={busy || !customization}
          onClick={() => void onReset().catch(() => {})}
        >
          {reset.isPending ? t("branding.reset.resetting") : t("branding.reset.action")}
        </Button>
        <Button type="button" disabled={busy} onClick={() => void save().catch(() => {})}>
          {update.isPending ? t("branding.saving") : t("branding.save")}
        </Button>
      </div>
    </div>
  );
}
