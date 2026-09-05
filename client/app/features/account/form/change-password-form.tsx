import { useState } from "react";
import type { TChangePasswordData } from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

export function ChangePasswordForm({
  submit,
  isPending,
  isError,
  error,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [done, setDone] = useState(false);

  return (
    <CardPanel
      title={t("account.password.title")}
      description={t("account.password.description")}
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setDone(false);
          void submit({
            currentPassword,
            newPassword,
            confirmPassword,
          } satisfies TChangePasswordData).then(() => {
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setDone(true);
          });
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="current-password">
            {t("account.password.current")}
          </Label>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="new-password">{t("account.password.new")}</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="confirm-password">
              {t("account.password.confirm")}
            </Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>
        </div>
        {isError ? (
          <p className="text-sm text-destructive">
            {error instanceof Error
              ? error.message
              : t("account.password.failed")}
          </p>
        ) : null}
        {done ? (
          <p className="text-sm text-muted-foreground">
            {t("account.password.saved")}
          </p>
        ) : null}
        <Button type="submit" disabled={isPending} className="w-fit">
          {isPending
            ? t("account.password.submitting")
            : t("account.password.submit")}
        </Button>
      </form>
    </CardPanel>
  );
}
