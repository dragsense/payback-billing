import { MonitorSmartphone, Trash2 } from "lucide-react";
import {
  TRUSTED_DEVICE_DAY_OPTIONS,
  type ITrustedDevicesResponse,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { useI18n } from "~/hooks";
import { formatDateTime } from "~/lib/date-format";
import { useOp, type OpsStore } from "~/ops";

/** Account page — how long "remember this device" lasts, and the browsers remembered. */
export function TrustedDevicesCard({ store }: { store: OpsStore }) {
  const { t } = useI18n();
  const listOp = useOp(store, "trustedDevices");
  const saveSettings = useOp(store, "setTrustedDeviceSettings");
  const removeOne = useOp(store, "removeTrustedDevice");
  const removeAll = useOp(store, "removeAllTrustedDevices");

  if (
    listOp.kind !== "query" ||
    saveSettings.kind !== "mutation" ||
    removeOne.kind !== "mutation" ||
    removeAll.kind !== "mutation"
  ) {
    return null;
  }

  const data = listOp.data as ITrustedDevicesResponse | undefined;
  const devices = data?.devices ?? [];

  return (
    <CardPanel
      title={t("auth.trustedDevices.title")}
      description={t("auth.trustedDevices.description")}
    >
      <div className="space-y-4">
        <div className="grid gap-2">
          <Label htmlFor="remember-device-days">
            {t("auth.trustedDevices.rememberFor")}
          </Label>
          <Select
            value={data ? String(data.rememberDays) : undefined}
            disabled={!data || saveSettings.isPending}
            onValueChange={(value) =>
              void saveSettings
                .run({ rememberDays: Number(value) })
                .catch(() => {})
            }
          >
            <SelectTrigger id="remember-device-days" className="w-full sm:w-60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TRUSTED_DEVICE_DAY_OPTIONS.map((days) => (
                <SelectItem key={days} value={String(days)}>
                  {days === 0
                    ? t("auth.trustedDevices.off")
                    : t("auth.trustedDevices.days", { days })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {devices.length ? (
          <ul className="divide-y rounded-md border">
            {devices.map((device) => (
              <li key={device.id} className="flex items-center gap-3 p-3">
                <MonitorSmartphone className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    <span className="truncate">
                      {device.deviceName ?? t("auth.trustedDevices.unknown")}
                    </span>
                    {device.current ? (
                      <Badge variant="secondary">
                        {t("auth.trustedDevices.thisDevice")}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {t("auth.trustedDevices.meta", {
                      ip: device.ipAddress ?? "—",
                      lastUsed: formatDateTime(device.lastUsedAt),
                      expires: formatDateTime(device.expiresAt),
                    })}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0"
                  aria-label={t("auth.trustedDevices.remove")}
                  disabled={removeOne.isPending}
                  onClick={() =>
                    void removeOne.run({ id: device.id }).catch(() => {})
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("auth.trustedDevices.empty")}
          </p>
        )}

        {devices.length ? (
          <Button
            type="button"
            variant="destructive"
            disabled={removeAll.isPending}
            onClick={() => void removeAll.run({}).catch(() => {})}
          >
            <Trash2 className="size-4" />
            {t("auth.trustedDevices.removeAll")}
          </Button>
        ) : null}
      </div>
    </CardPanel>
  );
}
