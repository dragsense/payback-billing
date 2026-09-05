import { useEffect, useState } from "react";
import {
  EDateFormat,
  ELanguage,
  ETheme,
  ETimeFormat,
  type IUserPreferences,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import { Page } from "~/layouts/page";
import { LOCALE_CATALOG } from "~/locales";
import { useOp, type QueryOpComponentProps } from "~/ops";
import { mergePreferences, resolvePreferences } from "../lib/preferences";

const selectClass =
  "flex h-9 w-full max-w-xs rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] disabled:opacity-50";

export function SettingsForm({ data, isPending, store }: QueryOpComponentProps) {
  const { t, setLanguage } = useI18n();
  const update = useOp(store, "updateSettings");
  const preferences = resolvePreferences(data);
  const [error, setError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    if (!savedFlash) return;
    const id = window.setTimeout(() => setSavedFlash(false), 2000);
    return () => window.clearTimeout(id);
  }, [savedFlash]);

  if (update.kind !== "mutation") return null;
  const busy = update.isPending;

  const save = async (patch: Partial<IUserPreferences>) => {
    setError(null);
    try {
      await update.run(mergePreferences(preferences, patch));
      if (patch.language) setLanguage(patch.language);
      setSavedFlash(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("settings.saveFailed"));
    }
  };

  const saveNotification = (
    key: keyof IUserPreferences["notifications"],
    value: boolean,
  ) => {
    void save({
      notifications: {
        ...preferences.notifications,
        [key]: value,
      },
    });
  };

  return (
    <Page title={t("settings.title")} description={t("settings.description")}>
      {isPending ? (
        <p className="text-sm text-muted-foreground">{t("settings.loading")}</p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid gap-6">
          <CardPanel
            title={t("settings.appearance.title")}
            description={t("settings.appearance.description")}
          >
            <div className="grid gap-4">
              <Field label={t("settings.appearance.theme")}>
                <select
                  className={selectClass}
                  value={preferences.theme.theme}
                  disabled={busy}
                  onChange={(e) => {
                    const value = e.target.value as ETheme;
                    if (
                      value === ETheme.LIGHT ||
                      value === ETheme.DARK ||
                      value === ETheme.SYSTEM
                    ) {
                      void save({ theme: { theme: value } });
                    }
                  }}
                >
                  <option value={ETheme.LIGHT}>
                    {t("settings.appearance.themeOptions.light")}
                  </option>
                  <option value={ETheme.DARK}>
                    {t("settings.appearance.themeOptions.dark")}
                  </option>
                  <option value={ETheme.SYSTEM}>
                    {t("settings.appearance.themeOptions.system")}
                  </option>
                </select>
              </Field>
              <Field label={t("settings.appearance.language")}>
                <select
                  className={selectClass}
                  value={preferences.language}
                  disabled={busy}
                  onChange={(e) => {
                    const value = e.target.value as ELanguage;
                    if (value in LOCALE_CATALOG) {
                      void save({ language: value });
                    }
                  }}
                >
                  <option value={ELanguage.EN}>
                    {t("settings.appearance.languageOptions.en")}
                  </option>
                  <option value={ELanguage.UR}>
                    {t("settings.appearance.languageOptions.ur")}
                  </option>
                </select>
              </Field>
            </div>
          </CardPanel>

          <CardPanel
            title={t("settings.time.title")}
            description={t("settings.time.description")}
          >
            <div className="grid gap-4">
              <Field label={t("settings.time.dateFormat")}>
                <select
                  className={selectClass}
                  value={preferences.time.dateFormat}
                  disabled={busy}
                  onChange={(e) => {
                    void save({
                      time: {
                        ...preferences.time,
                        dateFormat: e.target.value as EDateFormat,
                      },
                    });
                  }}
                >
                  {Object.values(EDateFormat).map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("settings.time.timeFormat")}>
                <select
                  className={selectClass}
                  value={preferences.time.timeFormat}
                  disabled={busy}
                  onChange={(e) => {
                    void save({
                      time: {
                        ...preferences.time,
                        timeFormat: e.target.value as ETimeFormat,
                      },
                    });
                  }}
                >
                  <option value={ETimeFormat.TWELVE_HOUR}>
                    {t("settings.time.timeOptions.12h")}
                  </option>
                  <option value={ETimeFormat.TWENTY_FOUR_HOUR}>
                    {t("settings.time.timeOptions.24h")}
                  </option>
                </select>
              </Field>
            </div>
          </CardPanel>
        </div>

        <div className="grid gap-6">
          <CardPanel
            title={t("settings.notifications.title")}
            description={t("settings.notifications.description")}
          >
            <div className="grid gap-3">
              <ToggleRow
                id="notif-in-app"
                label={t("settings.notifications.inApp")}
                hint={t("settings.notifications.inAppHint")}
                checked={preferences.notifications.inAppEnabled}
                disabled={busy}
                onChange={(checked) =>
                  saveNotification("inAppEnabled", checked)
                }
              />
              <ToggleRow
                id="notif-bell"
                label={t("settings.notifications.bell")}
                hint={t("settings.notifications.bellHint")}
                checked={preferences.notifications.bellEnabled}
                disabled={busy}
                onChange={(checked) => saveNotification("bellEnabled", checked)}
              />
              <ToggleRow
                id="notif-push"
                label={t("settings.notifications.push")}
                hint={t("settings.notifications.pushHint")}
                checked={preferences.notifications.pushEnabled}
                disabled={busy}
                onChange={(checked) => saveNotification("pushEnabled", checked)}
              />
            </div>
          </CardPanel>
        </div>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-destructive">{error}</p>
      ) : null}
      {savedFlash ? (
        <p className="mt-4 text-sm text-muted-foreground">{t("settings.saved")}</p>
      ) : null}
    </Page>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function ToggleRow({
  id,
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/60 px-3 py-3 transition-colors hover:bg-muted/40"
    >
      <input
        id={id}
        type="checkbox"
        className="mt-1 size-4 accent-primary"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium leading-tight">{label}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {hint}
        </span>
      </span>
    </label>
  );
}
