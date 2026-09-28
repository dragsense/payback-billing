import {
  updateProfileSchema,
  type IProfile,
  type TUpdateProfileData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import { fieldConfig, toValues } from "./my-profile-form";

type EditProfilePayload = { userId?: string };

/**
 * An operator editing someone else's personal details — the same fields the
 * person sees on their own account page, opened with `{ userId }` from a
 * business or client detail page.
 */
export function UserProfileModal({
  store,
  isOpen,
  isError,
  error,
  payload,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const target = (payload ?? {}) as EditProfilePayload;
  const profileOp = useOp(store, "getUserProfile");
  const profile =
    profileOp.kind === "query"
      ? (profileOp.data as IProfile | null | undefined)
      : undefined;

  if (!isOpen || !target.userId) return null;

  return (
    <Modal
      open={isOpen}
      title={t("profile.editTitle")}
      description={t("profile.editDescription")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("profile.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="user-profile-form" disabled={isPending}>
            {isPending ? t("profile.submitting") : t("profile.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        id="user-profile-form"
        key={profile?.id ?? target.userId}
        schema={updateProfileSchema}
        defaultValues={toValues(profile)}
        fieldConfig={fieldConfig(t)}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({
            userId: target.userId,
            ...(values as TUpdateProfileData),
          });
          close();
        }}
      >
        {({ fields }) => (
          <>
            {fields.phoneNumber}
            {fields.address}
            <div className="grid gap-2 sm:grid-cols-2">
              {fields.city}
              {fields.state}
              {fields.zipCode}
              {fields.country}
            </div>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
