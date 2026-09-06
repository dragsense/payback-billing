import { useState } from "react";
import { EIntegrationType } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

type IntegratePayload = {
  businessId: string;
};

const TYPE_OPTIONS = Object.values(EIntegrationType);

export function IntegrateModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as IntegratePayload;
  const [type, setType] = useState<EIntegrationType>(EIntegrationType.FBR);
  const [token, setToken] = useState("");

  if (!isOpen || !row.businessId) return null;

  return (
    <Modal
      open={isOpen}
      title={t("businesses.integrate.title")}
      description={t("businesses.integrate.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businesses.integrate.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="integrate-form"
            disabled={isPending || !token.trim()}
          >
            {isPending
              ? t("businesses.integrate.submitting")
              : t("businesses.integrate.submit")}
          </Button>
        </>
      }
    >
      <form
        id="integrate-form"
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit({
            businessId: row.businessId,
            type,
            token: token.trim(),
            isEnabled: true,
          }).then(() => {
            setToken("");
            close();
          });
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="int-type">{t("businesses.integrate.provider")}</Label>
          <select
            id="int-type"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={type}
            onChange={(e) => setType(e.target.value as EIntegrationType)}
          >
            {TYPE_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="int-token">{t("businesses.integrate.token")}</Label>
          <Input
            id="int-token"
            type="password"
            autoComplete="off"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
          />
        </div>
      </form>
    </Modal>
  );
}
