import { useEffect, useState } from "react";
import type { IStaff, TUpdateStaffData } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

type StaffPayload = IStaff & Record<string, unknown>;

export function EditStaffModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = payload as StaffPayload | null;
  const [specialization, setSpecialization] = useState("");
  const [experience, setExperience] = useState("");

  useEffect(() => {
    if (!row) return;
    setSpecialization(row.specialization ?? "");
    setExperience(row.experience != null ? String(row.experience) : "");
  }, [row]);

  if (!isOpen || !row) return null;

  return (
    <Modal
      open={isOpen}
      title={t("staff.edit.title")}
      description={t("staff.edit.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("staff.edit.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="edit-staff-form" disabled={isPending}>
            {isPending ? t("staff.edit.submitting") : t("staff.edit.submit")}
          </Button>
        </>
      }
    >
      <form
        id="edit-staff-form"
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const body: { id: string } & TUpdateStaffData = {
            id: row.id,
            specialization: specialization.trim() || null,
            experience: experience.trim() ? Number(experience) : null,
          };
          void submit(body).then(() => close());
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="edit-staff-spec">{t("staff.fields.specialization")}</Label>
          <Input
            id="edit-staff-spec"
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="edit-staff-exp">{t("staff.fields.experience")}</Label>
          <Input
            id="edit-staff-exp"
            type="number"
            min={0}
            max={80}
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}
