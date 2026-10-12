import { useState } from "react";
import type { z } from "zod";
import {
  createStaffSchema,
  EPermissionExtraAction,
  EResource,
  EStaffPayType,
  ESubscriptionFeatures,
  EUserLevels,
  updateStaffSchema,
  type IStaff,
  type TCreateStaffData,
  type TCreateStaffResponse,
  type TUpdateStaffData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useSession } from "~/features/auth";
import { PERMISSION_OPTIONS_OP, PermissionsSelect } from "~/features/permissions";
import { ROLE_OPTIONS_OP, RolesSelect } from "~/features/roles";
import { useI18n } from "~/hooks";
import { FieldShell } from "~/lib/form";
import { hasPermission } from "~/lib/permissions";
import type { MutationOpComponentProps } from "~/ops";
import { STAFF_PAY_TYPE_KEYS } from "../format";
import { StaffCredentialModal } from "./staff-credential-modal";

/**
 * `access` narrows the edit form to one grant list — the detail page's
 * "Assign roles" / "Assign permissions" actions. Only that list is shown and
 * only that list is sent, so the other is never touched.
 */
export type StaffAccessSection = "roles" | "permissions";
type StaffPayload = IStaff &
  Record<string, unknown> & { access?: StaffAccessSection };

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
  store,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const session = useSession();
  const [credentials, setCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);

  const row = (payload as StaffPayload | null) ?? null;
  const isEdit = Boolean(row?.id);
  const access = isEdit ? (row?.access ?? null) : null;
  const copy = access
    ? {
        ...EDIT_COPY,
        title: `staff.assign.${access}.title`,
        description: `staff.assign.${access}.description`,
      } as const
    : isEdit
      ? EDIT_COPY
      : CREATE_COPY;
  const formId = isEdit ? "edit-staff-form" : "create-staff-form";

  /**
   * Roles / permissions need the business's ROLES plan feature and both
   * option ops picked into this page's store. Without them the fields are
   * left out of the submit, so an edit never wipes existing grants.
   */
  const hasRolesFeature =
    session?.user.level === EUserLevels.PLATFORM_OWNER ||
    Boolean(
      session?.user.subscriptionFeatures?.includes(ESubscriptionFeatures.ROLES),
    );
  const canAssignAccess =
    hasRolesFeature &&
    Boolean(store.config.ops[ROLE_OPTIONS_OP]) &&
    Boolean(store.config.ops[PERMISSION_OPTIONS_OP]);

  // Pay type and salary belong to whoever may see pay; the server drops them
  // from anyone else's save, so the form does not offer them either.
  const canSetPay = hasPermission(session?.user, EResource.STAFF, [
    EPermissionExtraAction.VIEW_PAY,
    EPermissionExtraAction.PAY,
  ]);

  /**
   * The row's `user` relation maps straight onto the nested schema, so there is
   * no per-field default map to drift as the schemas change. One cast at the
   * boundary: the row is API-typed, the form is schema-typed.
   */
  const defaultValues = {
    user: {
      firstName: row?.user?.firstName ?? "",
      lastName: row?.user?.lastName ?? "",
      email: row?.user?.email ?? "",
    },
    specialization: row?.specialization ?? null,
    experience: row?.experience ?? null,
    payType: row?.payType ?? EStaffPayType.FIXED,
    salary: row?.salary ?? 0,
    // Empty on a new staff member — they follow the business's currency.
    currency: row?.currency ?? undefined,
    // On unless it was switched off — a new staff member can sign in.
    portalAccess: row?.portalAccess ?? true,
    roleIds: row?.user?.roles?.map((link) => link.roleId) ?? [],
    permissionIds:
      row?.user?.permissions?.map((link) => link.permissionId) ?? [],
  } as unknown as Partial<
    z.output<typeof createStaffSchema> | z.output<typeof updateStaffSchema>
  >;

  if (!isOpen && !credentials) return null;

  return (
    <>
      {isOpen ? (
        <Modal
          open={isOpen}
          title={t(copy.title)}
          description={t(copy.description)}
          onClose={close}
          // Assigning roles or permissions is one list — that stays small.
          className={access ? undefined : MODAL_LARGE_CLASS}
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
            schema={isEdit ? updateStaffSchema : createStaffSchema}
            /** `user` is nested one level down, so the form walks that far. */
            depth={1}
            defaultValues={defaultValues}
            fieldConfig={{
              "user.firstName": { label: t("staff.fields.firstName") },
              "user.lastName": { label: t("staff.fields.lastName") },
              "user.email": { label: t("staff.fields.email") },
              "user.gender": { hidden: true },
              "user.dateOfBirth": { hidden: true },
              specialization: { label: t("staff.fields.specialization") },
              experience: { label: t("staff.fields.experience") },
              payType: {
                hidden: !canSetPay,
                label: t("staff.pay.payType"),
                options: Object.values(EStaffPayType).map((value) => ({
                  label: t(STAFF_PAY_TYPE_KEYS[value]),
                  value,
                })),
              },
              salary: {
                hidden: !canSetPay,
                label: t("staff.pay.currentRate"),
              },
              currency: {
                hidden: !canSetPay,
                label: t("staff.pay.currency"),
                placeholder: t("staff.pay.currencyDefault"),
              },
              portalAccess: { label: t("staff.fields.portalAccess") },
              roleIds: {
                hidden: !canAssignAccess,
                render: ({ name, field, error: fieldError, disabled }) => (
                  <FieldShell
                    name={name}
                    label={t("staff.fields.roles")}
                    error={fieldError}
                  >
                    <RolesSelect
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
              permissionIds: {
                hidden: !canAssignAccess,
                render: ({ name, field, error: fieldError, disabled }) => (
                  <FieldShell
                    name={name}
                    label={t("staff.fields.permissions")}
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
            onSubmit={async (formValues) => {
              const { roleIds, permissionIds, ...base } = formValues;
              const values = canAssignAccess
                ? { ...base, roleIds, permissionIds }
                : base;

              if (row && access) {
                // One grant list only — the other stays exactly as it is.
                await submit({
                  id: row.id,
                  ...(access === "roles" ? { roleIds } : { permissionIds }),
                } as { id: string } & TUpdateStaffData);
                close();
                return;
              }

              if (row) {
                // The owner's account isn't editable here, only their profile.
                const { user: _user, ...rest } = values;
                await submit({ id: row.id, ...rest } as {
                  id: string;
                } & TUpdateStaffData);
                close();
                return;
              }

              const result = (await submit(
                values as TCreateStaffData,
              )) as TCreateStaffResponse;
              close();
              setCredentials({
                email: result.credentials.email,
                password: result.credentials.password,
              });
            }}
          >
            {({ fields }) =>
              access ? (
                <>{access === "roles" ? fields.roleIds : fields.permissionIds}</>
              ) : (
              <>
                {isEdit ? null : (
                  <div className="grid items-start gap-4 sm:grid-cols-3">
                    {fields["user.firstName"]}
                    {fields["user.lastName"]}
                    {fields["user.email"]}
                  </div>
                )}
                <div className="grid items-start gap-4 sm:grid-cols-3">
                  {fields.specialization}
                  {fields.experience}
                </div>
                {canSetPay ? (
                  <div className="grid items-start gap-4 sm:grid-cols-3">
                    {fields.payType}
                    {fields.salary}
                    {fields.currency}
                  </div>
                ) : null}
                {fields.portalAccess}
                {canAssignAccess ? (
                  <fieldset className="grid gap-4 rounded-lg border p-4">
                    <legend className="px-1 text-sm font-medium">
                      {t("staff.access")}
                    </legend>
                    {fields.roleIds}
                    {fields.permissionIds}
                  </fieldset>
                ) : null}
              </>
              )
            }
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
