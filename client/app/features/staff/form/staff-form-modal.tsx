import { useState } from "react";
import {
  createStaffFormSchema,
  updateStaffFormSchema,
  type IStaff,
  type TCreateStaffData,
  type TCreateStaffResponse,
  type TUpdateStaffData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { StaffCredentialModal } from "./staff-credential-modal";

type StaffPayload = IStaff & Record<string, unknown>;

const CREATE_COPY = {
  title: "staff.create.title",
  description: "staff.create.description",
  submit: "staff.create.submit",
  submitting: "staff.create.submitting",
  failed: "staff.create.failed",
} as const;

const EDIT_COPY = {
  title: "staff.edit.title",
  description: "staff.edit.description",
  submit: "staff.edit.submit",
  submitting: "staff.edit.submitting",
  failed: "staff.edit.failed",
} as const;

/** Single create/edit staff form — edit mode when the op passes a row. */
export function StaffFormModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const [credentials, setCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);

  const row = (payload as StaffPayload | null) ?? null;
  const isEdit = Boolean(row?.id);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-staff-form" : "create-staff-form";

  if (!isOpen && !credentials) return null;

  return (
    <>
      {isOpen ? (
        <Modal
          open={isOpen}
          title={t(copy.title)}
          description={t(copy.description)}
          onClose={close}
          className={isEdit ? undefined : MODAL_LARGE_CLASS}
          error={
            isError
              ? error instanceof Error
                ? error.message
                : t(copy.failed)
              : null
          }
          footer={
            <>
              <Button type="button" variant="outline" onClick={close}>
                {t("common.actions.cancel")}
              </Button>
              <Button type="submit" form={formId} disabled={isPending}>
                {isPending ? t(copy.submitting) : t(copy.submit)}
              </Button>
            </>
          }
        >
          <SchemaForm
            key={row?.id ?? "create"}
            id={formId}
            schema={isEdit ? updateStaffFormSchema : createStaffFormSchema}
            defaultValues={{
              firstName: row?.user?.firstName ?? "",
              lastName: row?.user?.lastName ?? "",
              email: row?.user?.email ?? "",
              specialization: row?.specialization ?? null,
              experience: row?.experience ?? null,
            }}
            fieldConfig={{
              firstName: { label: t("staff.fields.firstName") },
              lastName: { label: t("staff.fields.lastName") },
              email: { label: t("staff.fields.email") },
              specialization: { label: t("staff.fields.specialization") },
              experience: { label: t("staff.fields.experience") },
            }}
            className="grid gap-4"
            onSubmit={async (values) => {
              if (row) {
                const body: { id: string } & TUpdateStaffData = {
                  id: row.id,
                  specialization: values.specialization ?? null,
                  experience: values.experience ?? null,
                };
                await submit(body);
                close();
                return;
              }

              const body: TCreateStaffData = {
                user: {
                  email: values.email,
                  firstName: values.firstName,
                  lastName: values.lastName,
                },
                specialization: values.specialization ?? null,
                experience: values.experience ?? null,
              };
              const result = (await submit(body)) as TCreateStaffResponse;
              close();
              setCredentials({
                email: result.credentials.email,
                password: result.credentials.password,
              });
            }}
          >
            {({ fields }) => (
              <>
                {isEdit ? null : (
                  <>
                    <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                      {fields.firstName}
                      {fields.lastName}
                    </div>
                    {fields.email}
                  </>
                )}
                <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                  {fields.specialization}
                  {fields.experience}
                </div>
              </>
            )}
          </SchemaForm>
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
