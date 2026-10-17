import { useState, type FormEvent } from "react";
import { Mail, Smartphone } from "lucide-react";
import {
  ETwoFactorMethod,
  type ITwoFactorStatus,
  type TTwoFactorLoginMethod,
} from "@payback-billing/contracts";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import { TwoFactorStatusBadges } from "./two-factor-status-badges";

type Change = { method: TTwoFactorLoginMethod; enabled: boolean };

/**
 * Someone else's two-step methods, looked after by an operator: the status,
 * email on/off and app off (an app is only ever set up by its owner). Each
 * change is confirmed with the operator's own password. The host runs it —
 * the business page for its admin, the user page for a user.
 */
export function OperatorTwoFactorControls({
  status,
  canEdit,
  pending,
  onChange,
}: {
  status: ITwoFactorStatus;
  canEdit: boolean;
  pending: boolean;
  onChange: (change: Change & { currentPassword: string }) => Promise<unknown>;
}) {
  const { t } = useI18n();
  const [change, setChange] = useState<Change | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const close = () => {
    setChange(null);
    setError(null);
  };

  const confirm = async (currentPassword: string) => {
    if (!change) return;
    setError(null);
    try {
      await onChange({ ...change, currentPassword });
      close();
      setNotice(t("businesses.admin.twoFactorSaved"));
    } catch (runError) {
      setError(
        runError instanceof Error ? runError.message : t("businesses.admin.failed"),
      );
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">{t("auth.security.title")}</p>
      <TwoFactorStatusBadges status={status} />
      {canEdit ? (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setChange({
                method: ETwoFactorMethod.EMAIL,
                enabled: !status.emailOtpEnabled,
              })
            }
          >
            <Mail className="size-4" />
            {status.emailOtpEnabled
              ? t("auth.security.disableEmail")
              : t("businesses.admin.enableEmail")}
          </Button>
          {status.totpEnabled ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setChange({ method: ETwoFactorMethod.TOTP, enabled: false })
              }
            >
              <Smartphone className="size-4" />
              {t("auth.security.disableApp")}
            </Button>
          ) : null}
        </div>
      ) : null}
      <p className="text-xs text-muted-foreground">
        {t("businesses.admin.twoFactorNote")}
      </p>
      {notice ? (
        <p className="text-sm text-muted-foreground" role="status">
          {notice}
        </p>
      ) : null}

      {change ? (
        <Modal
          open
          title={
            change.method === ETwoFactorMethod.TOTP
              ? t("auth.security.disableApp")
              : change.enabled
                ? t("businesses.admin.enableEmail")
                : t("auth.security.disableEmail")
          }
          description={t("businesses.admin.confirmDescription")}
          onClose={close}
          error={error}
        >
          <OperatorPasswordForm
            pending={pending}
            destructive={!change.enabled}
            submitLabel={t("auth.security.confirm")}
            onSubmit={confirm}
          />
        </Modal>
      ) : null}
    </div>
  );
}

/** The operator's own password — confirms a change to someone else's sign-in. */
function OperatorPasswordForm({
  pending,
  destructive,
  submitLabel,
  onSubmit,
}: {
  pending: boolean;
  destructive: boolean;
  submitLabel: string;
  onSubmit: (password: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (password) void onSubmit(password);
  };
  return (
    <form className="grid gap-4" onSubmit={submit}>
      <div className="grid gap-2">
        <Label htmlFor="operator-password">{t("businesses.admin.yourPassword")}</Label>
        <Input
          id="operator-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <Button
        type="submit"
        variant={destructive ? "destructive" : "default"}
        disabled={pending || !password}
      >
        {submitLabel}
      </Button>
    </form>
  );
}
