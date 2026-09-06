import { useState } from "react";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

type OwnerPayload = {
  id: string;
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};

export function EditOwnerModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as OwnerPayload;
  const [email, setEmail] = useState(row.user?.email ?? "");
  const [firstName, setFirstName] = useState(row.user?.firstName ?? "");
  const [lastName, setLastName] = useState(row.user?.lastName ?? "");

  if (!isOpen || !row.id) return null;

  return (
    <Modal
      open={isOpen}
      title={t("businesses.editOwner.title")}
      description={t("businesses.editOwner.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businesses.editOwner.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="edit-owner-form" disabled={isPending}>
            {isPending
              ? t("businesses.editOwner.submitting")
              : t("businesses.editOwner.submit")}
          </Button>
        </>
      }
    >
      <form
        id="edit-owner-form"
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit({
            id: row.id,
            user: {
              email: email.trim(),
              firstName: firstName.trim(),
              lastName: lastName.trim(),
            },
          }).then(() => close());
        }}
      >
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
          <div className="grid gap-2">
            <Label htmlFor="owner-first">{t("businesses.fields.firstName")}</Label>
            <Input
              id="owner-first"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="owner-last">{t("businesses.fields.lastName")}</Label>
            <Input
              id="owner-last"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="owner-email">{t("businesses.fields.email")}</Label>
          <Input
            id="owner-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
      </form>
    </Modal>
  );
}
