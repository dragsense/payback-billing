import {
  ETwoFactorMethod,
  type ITwoFactorStatus,
} from "@payback-billing/contracts";
import { Badge } from "~/components/ui/badge";
import { useI18n } from "~/hooks";

/** On/off per method — the same read-out on the account page and for operators. */
export function TwoFactorStatusBadges({ status }: { status: ITwoFactorStatus }) {
  const { t } = useI18n();
  const both = status.totpEnabled && status.emailOtpEnabled;
  const rows = [
    { method: ETwoFactorMethod.TOTP, label: t("auth.security.app"), on: status.totpEnabled },
    { method: ETwoFactorMethod.EMAIL, label: t("auth.security.email"), on: status.emailOtpEnabled },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {rows.map((row) => (
        <Badge key={row.method} variant={row.on ? "default" : "outline"}>
          {row.label}: {row.on ? t("auth.security.on") : t("auth.security.off")}
          {both && status.preferredMethod === row.method
            ? ` · ${t("auth.security.preferred")}`
            : ""}
        </Badge>
      ))}
    </div>
  );
}
