import { useState } from "react";
import type { TCreateStaffData, TCreateStaffResponse } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { StaffCredentialModal } from "./staff-credential-modal";

export function CreateStaffModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [experience, setExperience] = useState("");
  const [credentials, setCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);

  const resetForm = () => {
    setEmail("");
    setFirstName("");
    setLastName("");
    setSpecialization("");
    setExperience("");
  };

  if (!isOpen && !credentials) return null;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const body: TCreateStaffData = {
      user: {
        email: email.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      },
      specialization: specialization.trim() || null,
      experience: experience.trim() ? Number(experience) : null,
    };

    const result = (await submit(body)) as TCreateStaffResponse;
    close();
    setCredentials({
      email: result.credentials.email,
      password: result.credentials.password,
    });
    resetForm();
  };

  return (
    <>
      {isOpen ? (
        <Modal
          title={t("staff.create.title")}
          description={t("staff.create.description")}
          onClose={close}
          className={MODAL_LARGE_CLASS}
          error={
            isError
              ? error instanceof Error
                ? error.message
                : t("staff.create.failed")
              : null
          }
          footer={
            <>
              <Button type="button" variant="outline" onClick={close}>
                {t("common.actions.cancel")}
              </Button>
              <Button type="submit" form="create-staff-form" disabled={isPending}>
                {isPending ? t("staff.create.submitting") : t("staff.create.submit")}
              </Button>
            </>
          }
        >
          <form
            id="create-staff-form"
            className="grid gap-4"
            onSubmit={(e) => void onSubmit(e)}
          >
            <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
              <div className="grid gap-2">
                <Label htmlFor="staff-first">{t("staff.fields.firstName")}</Label>
                <Input
                  id="staff-first"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="staff-last">{t("staff.fields.lastName")}</Label>
                <Input
                  id="staff-last"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="staff-email">{t("staff.fields.email")}</Label>
              <Input
                id="staff-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
              <div className="grid gap-2">
                <Label htmlFor="staff-spec">{t("staff.fields.specialization")}</Label>
                <Input
                  id="staff-spec"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="staff-exp">{t("staff.fields.experience")}</Label>
                <Input
                  id="staff-exp"
                  type="number"
                  min={0}
                  max={80}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                />
              </div>
            </div>
          </form>
        </Modal>
      ) : null}

      {credentials ? (
        <StaffCredentialModal
          open
          email={credentials.email}
          password={credentials.password}
          onClose={() => setCredentials(null)}
        />
      ) : null}
    </>
  );
}
