import {
  updateProfileSchema,
  type IProfile,
  type TUpdateProfileData,
} from "@payback-billing/contracts";
import { CardPanel } from "~/components/layout-ui";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";

/** The signed-in person editing their own personal details (`PATCH /profiles/me`). */
export function MyProfileForm({
  submit,
  isPending,
  isError,
  error,
  store,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const myProfile = useOp(store, "myProfileDetails");
  const profile =
    myProfile.kind === "query"
      ? (myProfile.data as IProfile | undefined)
      : undefined;
  const loading = myProfile.kind === "query" && myProfile.isPending && !profile;

  return (
    <CardPanel
      title={t("profile.title")}
      description={t("profile.description")}
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">{t("profile.loading")}</p>
      ) : null}
      {profile ? (
        <SchemaForm
          key={profile.id}
          schema={updateProfileSchema}
          defaultValues={toValues(profile)}
          fieldConfig={fieldConfig(t)}
          onSubmit={async (values) => {
            await submit(values as TUpdateProfileData);
          }}
          className="grid gap-4"
        >
          {({ fields, isSubmitting }) => (
            <>
              {fields.phoneNumber}
              {fields.address}
              <div className="grid gap-2 sm:grid-cols-2">
                {fields.city}
                {fields.state}
                {fields.zipCode}
                {fields.country}
              </div>
              {isError ? (
                <p className="text-sm text-destructive">
                  {error instanceof Error
                    ? error.message
                    : t("profile.failed")}
                </p>
              ) : null}
              <Button
                type="submit"
                disabled={isPending || isSubmitting}
                className="w-fit"
              >
                {isPending || isSubmitting
                  ? t("profile.submitting")
                  : t("profile.submit")}
              </Button>
            </>
          )}
        </SchemaForm>
      ) : null}
    </CardPanel>
  );
}

/** Nulls off the wire become empty strings so the inputs stay controlled. */
export function toValues(profile?: IProfile | null): TUpdateProfileData {
  return {
    phoneNumber: profile?.phoneNumber ?? "",
    address: profile?.address ?? "",
    city: profile?.city ?? "",
    state: profile?.state ?? "",
    zipCode: profile?.zipCode ?? "",
    country: profile?.country ?? "",
  };
}

type TFn = ReturnType<typeof useI18n>["t"];

export function fieldConfig(t: TFn) {
  return {
    phoneNumber: { label: t("profile.fields.phoneNumber") },
    address: { label: t("profile.fields.address") },
    city: { label: t("profile.fields.city") },
    state: { label: t("profile.fields.state") },
    zipCode: { label: t("profile.fields.zipCode") },
    country: { label: t("profile.fields.country") },
    imageId: { hidden: true },
  };
}
