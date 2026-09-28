import {
  updateBusinessFeaturesSchema,
  type IBusinessFeatures,
} from "@payback-billing/contracts";
import { FEATURE_OPTIONS } from "~/features/subscription";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

/** The payload: which business, and the overrides it currently has. */
type FeaturesPayload = {
  businessId: string;
  features?: IBusinessFeatures | null;
};

/**
 * Edit a business's feature overrides on their own endpoint.
 *
 * Separate from the business form, like its company and its owner: saving a
 * business's name should not also rewrite what it is allowed to do.
 */
export function BusinessFeaturesModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as FeaturesPayload;

  if (!isOpen || !row.businessId) return null;

  const options = FEATURE_OPTIONS.map((opt) => ({
    label: t(opt.labelKey),
    value: opt.value,
  }));

  return (
    <Modal
      open={isOpen}
      title={t("businessFeatures.edit.title")}
      description={t("businessFeatures.edit.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businessFeatures.edit.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="business-features-form" disabled={isPending}>
            {isPending
              ? t("businessFeatures.edit.submitting")
              : t("businessFeatures.edit.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row.businessId}
        id="business-features-form"
        schema={updateBusinessFeaturesSchema}
        defaultValues={{
          includeFeatures: row.features?.includeFeatures ?? [],
          excludeFeatures: row.features?.excludeFeatures ?? [],
        }}
        fieldConfig={{
          includeFeatures: {
            label: t("businesses.fields.includeFeatures"),
            options,
          },
          excludeFeatures: {
            label: t("businesses.fields.excludeFeatures"),
            options,
          },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ businessId: row.businessId, ...values });
          close();
        }}
      >
        {({ fields }) => (
          <>
            {fields.includeFeatures}
            <p className="text-xs text-muted-foreground">
              {t("businesses.fields.includeFeaturesHint")}
            </p>
            {fields.excludeFeatures}
            <p className="text-xs text-muted-foreground">
              {t("businesses.fields.excludeFeaturesHint")}
            </p>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
