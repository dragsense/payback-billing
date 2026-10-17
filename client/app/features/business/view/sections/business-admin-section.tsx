import { useEffect, useState, type FormEvent } from "react";
import { KeyRound, Mail, Pencil, Smartphone } from "lucide-react";
import {
  ETwoFactorMethod,
  resetBusinessAdminPasswordSchema,
  updateBusinessAdminSchema,
  type IBusinessAdmin,
  type TResetBusinessAdminPasswordData,
  type TTwoFactorLoginMethod,
  type TUpdateBusinessAdminData,
} from "@payback-billing/contracts";
import { CardPanel, DetailField } from "~/components/layout-ui";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { TwoFactorStatusBadges } from "~/features/auth";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";

type Dialog =
  | { kind: "edit" }
  | { kind: "password" }
  | { kind: "twoFactor"; method: TTwoFactorLoginMethod; enabled: boolean };

/**
 * The business's ADMIN login — its owner's account on the business's own
 * domain. The platform owner (any business) or the business's owner looks
 * after it here: profile, password and two-step methods.
 */
export function BusinessAdminSection({
  store,
  businessId,
}: {
  store: OpsStore;
  businessId: string;
}) {
  const { t } = useI18n();
  const adminOp = useOp(store, "getBusinessAdmin");
  const update = useOp(store, "updateBusinessAdmin");
  const resetPassword = useOp(store, "resetBusinessAdminPassword");
  const setTwoFactor = useOp(store, "setBusinessAdminTwoFactor");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (adminOp.kind === "query") adminOp.setParams({ id: businessId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId]);

  if (
    adminOp.kind !== "query" ||
    update.kind !== "mutation" ||
    resetPassword.kind !== "mutation" ||
    setTwoFactor.kind !== "mutation"
  ) {
    return null;
  }

  const admin = adminOp.data as IBusinessAdmin | null | undefined;
  const canEdit = update.allowed;

  const close = () => {
    setDialog(null);
    setError(null);
  };

  const run = async (action: () => Promise<unknown>, done: string) => {
    setError(null);
    try {
      await action();
      close();
      setNotice(done);
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : t("businesses.admin.failed"));
    }
  };

  if (adminOp.isError) {
    return (
      <CardPanel title={t("businesses.admin.title")}>
        <p className="text-sm text-muted-foreground">
          {adminOp.error?.message ?? t("businesses.admin.failed")}
        </p>
      </CardPanel>
    );
  }

  const twoFactor = admin?.twoFactor;

  return (
    <CardPanel
      title={t("businesses.admin.title")}
      description={t("businesses.admin.description")}
      loading={adminOp.isPending && !admin}
      action={
        admin && canEdit ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "edit" })}>
              <Pencil className="size-4" />
              {t("common.actions.edit")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "password" })}>
              <KeyRound className="size-4" />
              {t("businesses.admin.resetPassword")}
            </Button>
          </div>
        ) : null
      }
    >
      {admin && twoFactor ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <DetailField label={t("businesses.admin.name")} value={`${admin.user.firstName} ${admin.user.lastName}`} />
            <DetailField label={t("businesses.admin.email")} value={admin.user.email} />
            <DetailField
              label={t("businesses.admin.status")}
              value={admin.user.isActive ? t("businesses.admin.active") : t("businesses.admin.inactive")}
            />
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium">{t("auth.security.title")}</p>
            <TwoFactorStatusBadges status={twoFactor} />
            {canEdit ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDialog({
                      kind: "twoFactor",
                      method: ETwoFactorMethod.EMAIL,
                      enabled: !twoFactor.emailOtpEnabled,
                    })
                  }
                >
                  <Mail className="size-4" />
                  {twoFactor.emailOtpEnabled
                    ? t("auth.security.disableEmail")
                    : t("businesses.admin.enableEmail")}
                </Button>
                {twoFactor.totpEnabled ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setDialog({ kind: "twoFactor", method: ETwoFactorMethod.TOTP, enabled: false })
                    }
                  >
                    <Smartphone className="size-4" />
                    {t("auth.security.disableApp")}
                  </Button>
                ) : null}
              </div>
            ) : null}
            <p className="text-xs text-muted-foreground">{t("businesses.admin.twoFactorNote")}</p>
          </div>

          {notice ? (
            <p className="text-sm text-muted-foreground" role="status">
              {notice}
            </p>
          ) : null}
        </div>
      ) : null}

      {dialog && admin ? (
        <Modal
          open
          title={
            dialog.kind === "edit"
              ? t("businesses.admin.editTitle")
              : dialog.kind === "password"
                ? t("businesses.admin.resetPassword")
                : dialog.method === ETwoFactorMethod.TOTP
                  ? t("auth.security.disableApp")
                  : dialog.enabled
                    ? t("businesses.admin.enableEmail")
                    : t("auth.security.disableEmail")
          }
          description={
            dialog.kind === "edit"
              ? t("businesses.admin.editDescription")
              : dialog.kind === "password"
                ? t("businesses.admin.resetPasswordDescription")
                : t("businesses.admin.confirmDescription")
          }
          onClose={close}
          error={error}
        >
          {dialog.kind === "edit" ? (
            <SchemaForm
              schema={updateBusinessAdminSchema}
              defaultValues={{
                firstName: admin.user.firstName,
                lastName: admin.user.lastName,
                isActive: admin.user.isActive ?? true,
              }}
              fieldConfig={{
                firstName: { label: t("businesses.admin.firstName") },
                lastName: { label: t("businesses.admin.lastName") },
                isActive: { label: t("businesses.admin.active") },
              }}
              className="grid gap-4"
              onSubmit={async (values) => {
                const { firstName, lastName, isActive } = values as TUpdateBusinessAdminData;
                await run(
                  () => update.run({ id: businessId, firstName, lastName, isActive }),
                  t("businesses.admin.saved"),
                );
              }}
            >
              {({ fields, isSubmitting }) => (
                <>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {fields.firstName}
                    {fields.lastName}
                  </div>
                  {fields.isActive}
                  <Button type="submit" disabled={update.isPending || isSubmitting}>
                    {t("common.actions.save")}
                  </Button>
                </>
              )}
            </SchemaForm>
          ) : dialog.kind === "password" ? (
            <SchemaForm
              schema={resetBusinessAdminPasswordSchema}
              fieldConfig={{
                currentPassword: { label: t("businesses.admin.yourPassword") },
                newPassword: { label: t("account.password.new") },
                confirmPassword: { label: t("account.password.confirm") },
              }}
              className="grid gap-4"
              onSubmit={async (values) => {
                await run(
                  () =>
                    resetPassword.run({
                      id: businessId,
                      ...(values as TResetBusinessAdminPasswordData),
                    }),
                  t("businesses.admin.passwordReset"),
                );
              }}
            >
              {({ fields, isSubmitting }) => (
                <>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {fields.newPassword}
                    {fields.confirmPassword}
                  </div>
                  {fields.currentPassword}
                  <p className="text-sm text-muted-foreground">
                    {t("businesses.admin.resetPasswordNote")}
                  </p>
                  <Button type="submit" disabled={resetPassword.isPending || isSubmitting}>
                    {t("businesses.admin.resetPassword")}
                  </Button>
                </>
              )}
            </SchemaForm>
          ) : (
            <OperatorPasswordForm
              pending={setTwoFactor.isPending}
              destructive={!dialog.enabled}
              submitLabel={t("auth.security.confirm")}
              onSubmit={(currentPassword) =>
                run(
                  () =>
                    setTwoFactor.run({
                      id: businessId,
                      method: dialog.method,
                      enabled: dialog.enabled,
                      currentPassword,
                    }),
                  t("businesses.admin.twoFactorSaved"),
                )
              }
            />
          )}
        </Modal>
      ) : null}
    </CardPanel>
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
