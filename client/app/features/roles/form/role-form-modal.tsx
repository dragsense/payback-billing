import {
  createRoleSchema,
  updateRoleSchema,
  type IRole,
  type TCreateRoleData,
  type TUpdateRoleData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { PermissionsSelect } from "~/features/permissions";
import { useI18n } from "~/hooks";
import { FieldShell } from "~/lib/form";
import type { MutationOpComponentProps } from "~/ops";

const CREATE_COPY = {
  title: "roles.create.title",
  description: "roles.create.description",
  submit: "roles.create.submit",
  submitting: "roles.create.submitting",
  failed: "roles.create.failed",
} as const;

const EDIT_COPY = {
  title: "roles.edit.title",
  description: "roles.edit.description",
  submit: "roles.edit.submit",
  submitting: "roles.edit.submitting",
  failed: "roles.edit.failed",
} as const;

function isRole(value: unknown): value is IRole {
  return Boolean(
    value && typeof value === "object" && "id" in value && "code" in value,
  );
}

/**
 * Single create/edit role form — edit mode when the op passes a row. The
 * permissions dropdown reads `listPermissionOptions` from the page store.
 */
export function RoleFormModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
  store,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isRole(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-role-form" : "create-role-form";

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t(copy.title)}
      description={t(copy.description)}
      onClose={close}
      className={MODAL_LARGE_CLASS}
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
        schema={isEdit ? updateRoleSchema : createRoleSchema}
        defaultValues={{
          name: row?.name ?? "",
          code: row?.code ?? null,
          description: row?.description ?? null,
          permissionIds:
            row?.rolePermissions?.map((link) => link.permissionId) ?? [],
        }}
        fieldConfig={{
          name: { label: t("roles.fields.name") },
          code: {
            label: t("roles.fields.code"),
            placeholder: t("roles.codeHint"),
          },
          description: { label: t("roles.fields.description") },
          permissionIds: {
            render: ({ name, field, error: fieldError, disabled }) => (
              <FieldShell
                name={name}
                label={t("roles.fields.permissions")}
                error={fieldError}
              >
                <PermissionsSelect
                  id={name}
                  store={store}
                  value={field.value ?? []}
                  onChange={field.onChange}
                  invalid={Boolean(fieldError)}
                  disabled={disabled}
                />
              </FieldShell>
            ),
          },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          if (row) {
            await submit({ id: row.id, ...values } as TUpdateRoleData & {
              id: string;
            });
          } else {
            await submit(values as TCreateRoleData);
          }
          close();
        }}
      >
        {({ fields }) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {fields.name}
              {fields.code}
            </div>
            {fields.description}
            {fields.permissionIds}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
