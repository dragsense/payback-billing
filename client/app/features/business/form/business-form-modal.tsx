import { useEffect, useState } from "react";
import type { z } from "zod";
import {
  createBusinessSchema,
  updateBusinessSchema,
  type ESubscriptionFeatures,
  type IBusiness,
  type ICompanyInformation,
  type TCreateBusinessData,
  type ICreateBusinessResponse,
  type TUpdateBusinessData,
} from "@payback-billing/contracts";
import { FEATURE_OPTIONS, toggleInList } from "~/features/subscription/form/options";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { businessesService } from "../api";
import { CredentialModal } from "./credential-modal";

type BusinessDetail = IBusiness & {
  companyInformation?: ICompanyInformation | null;
};

const CREATE_COPY = {
  title: "businesses.create.title",
  description: "businesses.create.description",
  submit: "businesses.create.submit",
  submitting: "businesses.create.submitting",
  failed: "businesses.create.failed",
} as const;

const EDIT_COPY = {
  title: "businesses.edit.title",
  description: "businesses.edit.description",
  submit: "businesses.edit.submit",
  submitting: "businesses.edit.submitting",
  failed: "businesses.edit.failed",
} as const;

function isBusiness(value: unknown): value is IBusiness {
  return Boolean(
    value && typeof value === "object" && "id" in value && "name" in value,
  );
}

/** Nested schema values map straight onto the API body — no flattening. */
function toDefaultValues(
  row: BusinessDetail | null,
): z.output<typeof createBusinessSchema> {
  const user = row?.user ?? null;
  const company = row?.companyInformation ?? null;

  return {
    name: row?.name ?? "",
    subdomain: row?.subdomain ?? "",
    includeFeatures: row?.includeFeatures ?? [],
    excludeFeatures: row?.excludeFeatures ?? [],
    user: {
      firstName: user?.firstName ?? "",
      lastName: user?.lastName ?? "",
      email: user?.email ?? "",
    },
    companyInformation: {
      companyName: company?.companyName ?? undefined,
      ntn: company?.ntn ?? null,
      companyAddress: company?.companyAddress ?? null,
      companyPhoneNumber: company?.companyPhoneNumber ?? null,
      companyProvince: company?.companyProvince ?? null,
      companyCountry: company?.companyCountry ?? null,
      isRegistered: company?.isRegistered ?? false,
      bankNotes: company?.bankNotes ?? null,
      companyLogoId: company?.companyLogoId ?? null,
    },
  };
}

/** Single create/edit business form — edit mode when the op passes a row. */
export function BusinessFormModal({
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
    businessName: string;
    subdomain: string | null;
  } | null>(null);

  const editRow = isBusiness(payload) ? payload : null;
  const isEdit = Boolean(editRow);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [detail, setDetail] = useState<BusinessDetail | null>(null);

  useEffect(() => {
    if (!isOpen || !editRow) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setDetail(null);
    void businessesService
      .getOne(editRow.id, { _relations: ["user"] })
      .then((full) => {
        if (!cancelled) setDetail(full as BusinessDetail);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : t("businesses.edit.loadFailed"),
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, editRow?.id]);

  if (!isOpen && !credentials) return null;

  const waitingForDetail = isEdit && (loading || Boolean(loadError) || !detail);

  return (
    <>
      {isOpen ? (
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
              : loadError
          }
          footer={
            waitingForDetail ? null : (
              <>
                <Button type="button" variant="outline" onClick={close}>
                  {t("common.actions.cancel")}
                </Button>
                <Button type="submit" form="business-form" disabled={isPending}>
                  {isPending ? t(copy.submitting) : t(copy.submit)}
                </Button>
              </>
            )
          }
        >
          {isEdit && loading ? (
            <p className="text-sm text-muted-foreground">
              {t("businesses.edit.loading")}
            </p>
          ) : isEdit && loadError ? (
            <p className="text-sm text-destructive">{loadError}</p>
          ) : (
            <SchemaForm
              key={editRow?.id ?? "create"}
              id="business-form"
              schema={isEdit ? updateBusinessSchema : createBusinessSchema}
              nested
              defaultValues={toDefaultValues(detail)}
              fieldConfig={{
                name: { label: t("businesses.fields.businessName") },
                subdomain: { label: t("businesses.fields.subdomain") },
                includeFeatures: { hidden: true },
                excludeFeatures: { hidden: true },
                "user.firstName": {
                  label: t("businesses.fields.ownerFirstName"),
                },
                "user.lastName": {
                  label: t("businesses.fields.ownerLastName"),
                },
                "user.email": { label: t("businesses.fields.ownerEmail") },
                "user.gender": { hidden: true },
                "user.dateOfBirth": { hidden: true },
                "companyInformation.companyName": {
                  label: t("businesses.fields.companyName"),
                },
                "companyInformation.ntn": {
                  label: t("businesses.fields.ntn"),
                  placeholder: t("businesses.fields.ntnPlaceholder"),
                },
                "companyInformation.companyAddress": {
                  label: t("businesses.fields.address"),
                },
                "companyInformation.companyPhoneNumber": {
                  label: t("businesses.fields.phone"),
                },
                "companyInformation.companyProvince": {
                  label: t("businesses.fields.province"),
                },
                "companyInformation.companyCountry": {
                  label: t("businesses.fields.country"),
                },
                "companyInformation.bankNotes": {
                  label: t("businesses.fields.bankNotes"),
                },
                "companyInformation.isRegistered": {
                  label: t("businesses.fields.isRegistered"),
                },
                "companyInformation.companyLogoId": { hidden: true },
              }}
              className="grid gap-4"
              onSubmit={async (values) => {
                if (editRow) {
                  await submit({
                    id: editRow.id,
                    ...values,
                  } as TUpdateBusinessData & { id: string });
                  close();
                  return;
                }

                const result = (await submit(
                  values as TCreateBusinessData,
                )) as ICreateBusinessResponse;
                close();
                setCredentials({
                  email: result.credentials.email,
                  password: result.credentials.password,
                  businessName: values.name ?? "",
                  subdomain: values.subdomain ?? null,
                });
              }}
            >
              {({ fields, form }) => (
                <>
                  {fields.name}
                  {fields.subdomain}
                  <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                    {fields["user.firstName"]}
                    {fields["user.lastName"]}
                  </div>
                  {fields["user.email"]}

                  <fieldset className="grid gap-3 rounded-lg border border-border/60 p-3">
                    <legend className="px-1 text-sm font-medium">
                      {t("businesses.create.companyInformation")}
                    </legend>
                    {fields["companyInformation.companyName"]}
                    {fields["companyInformation.ntn"]}
                    {fields["companyInformation.companyAddress"]}
                    {fields["companyInformation.companyPhoneNumber"]}
                    <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                      {fields["companyInformation.companyProvince"]}
                      {fields["companyInformation.companyCountry"]}
                    </div>
                    {fields["companyInformation.bankNotes"]}
                    {fields["companyInformation.isRegistered"]}
                  </fieldset>

                  <FeaturePickers
                    includeFeatures={form.watch("includeFeatures") ?? []}
                    excludeFeatures={form.watch("excludeFeatures") ?? []}
                    onIncludeChange={(next) =>
                      form.setValue("includeFeatures", next, {
                        shouldValidate: true,
                      })
                    }
                    onExcludeChange={(next) =>
                      form.setValue("excludeFeatures", next, {
                        shouldValidate: true,
                      })
                    }
                  />
                </>
              )}
            </SchemaForm>
          )}
        </Modal>
      ) : null}

      {credentials ? (
        <CredentialModal
          open
          email={credentials.email}
          password={credentials.password}
          businessName={credentials.businessName}
          subdomain={credentials.subdomain}
          onClose={() => setCredentials(null)}
        />
      ) : null}
    </>
  );
}

function FeaturePickers({
  includeFeatures,
  excludeFeatures,
  onIncludeChange,
  onExcludeChange,
}: {
  includeFeatures: ESubscriptionFeatures[];
  excludeFeatures: ESubscriptionFeatures[];
  onIncludeChange: (next: ESubscriptionFeatures[]) => void;
  onExcludeChange: (next: ESubscriptionFeatures[]) => void;
}) {
  const { t } = useI18n();

  return (
    <>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">
          {t("businesses.fields.includeFeatures")}
        </legend>
        <p className="text-xs text-muted-foreground">
          {t("businesses.fields.includeFeaturesHint")}
        </p>
        <div className="flex flex-wrap gap-3">
          {FEATURE_OPTIONS.map((opt) => (
            <label
              key={`inc-${opt.value}`}
              className="flex items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                checked={includeFeatures.includes(opt.value)}
                onChange={(e) =>
                  onIncludeChange(
                    toggleInList(includeFeatures, opt.value, e.target.checked),
                  )
                }
              />
              {t(opt.labelKey)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">
          {t("businesses.fields.excludeFeatures")}
        </legend>
        <p className="text-xs text-muted-foreground">
          {t("businesses.fields.excludeFeaturesHint")}
        </p>
        <div className="flex flex-wrap gap-3">
          {FEATURE_OPTIONS.map((opt) => (
            <label
              key={`exc-${opt.value}`}
              className="flex items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                checked={excludeFeatures.includes(opt.value)}
                onChange={(e) =>
                  onExcludeChange(
                    toggleInList(excludeFeatures, opt.value, e.target.checked),
                  )
                }
              />
              {t(opt.labelKey)}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
