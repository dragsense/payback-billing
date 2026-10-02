import { updateUserSchema, type IUser } from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { genderOptions } from "./gender-options";
import type { MutationOpComponentProps } from "~/ops";
import { ageFromDateOfBirth } from "./owner-fields";

/** The payload: the user being edited. */
type UserPayload = { user?: IUser | null };

/**
 * Edit a user on its own endpoint (`PATCH /users/:id`).
 *
 * The person behind a business or a client is a user record, so it is edited as
 * one — a business form has no business rewriting the users table on the side.
 */
export function UserFormModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const user = (payload as UserPayload | undefined)?.user ?? null;

  if (!isOpen || !user) return null;

  return (
    <Modal
      open={isOpen}
      title={t("users.edit.title")}
      description={t("users.edit.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("users.edit.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="user-form" disabled={isPending}>
            {isPending ? t("users.edit.submitting") : t("users.edit.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={user.id}
        id="user-form"
        schema={updateUserSchema}
        defaultValues={{
          firstName: user.firstName ?? "",
          lastName: user.lastName ?? "",
          email: user.email ?? "",
          gender: user.gender ?? undefined,
          dateOfBirth: user.dateOfBirth
            ? new Date(user.dateOfBirth)
            : undefined,
        }}
        fieldConfig={{
          firstName: { label: t("users.fields.firstName") },
          lastName: { label: t("users.fields.lastName") },
          email: { label: t("users.fields.email") },
          gender: { label: t("users.fields.gender"), options: genderOptions(t) },
          dateOfBirth: {
            label: t("users.fields.dateOfBirth"),
            maxDate: new Date(),
          },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          await submit({ id: user.id, ...values });
          close();
        }}
      >
        {({ fields, form }) => {
          const age = ageFromDateOfBirth(form.watch("dateOfBirth"));
          return (
            <>
              {fields.firstName}
              {fields.lastName}
              <div className="sm:col-span-2">{fields.email}</div>
              {fields.gender}
              {fields.dateOfBirth}
              {age == null ? null : (
                <p className="text-xs text-muted-foreground sm:col-span-2">
                  {t("users.owner.age", { age: String(age) })}
                </p>
              )}
            </>
          );
        }}
      </SchemaForm>
    </Modal>
  );
}
