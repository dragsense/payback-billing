import { useState } from "react";
import type { ESubscriptionFeatures } from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { FeaturePickers } from "~/features/business/form/create-business-modal";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

type BusinessPayload = {
  id: string;
  name?: string;
  subdomain?: string | null;
  includeFeatures?: ESubscriptionFeatures[];
  excludeFeatures?: ESubscriptionFeatures[];
};

/** Business row fields only (no owner / company). */
export function EditBusinessFieldsModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as BusinessPayload;
  const [name, setName] = useState(row.name ?? "");
  const [subdomain, setSubdomain] = useState(row.subdomain ?? "");
  const [includeFeatures, setIncludeFeatures] = useState<
    ESubscriptionFeatures[]
  >(row.includeFeatures ?? []);
  const [excludeFeatures, setExcludeFeatures] = useState<
    ESubscriptionFeatures[]
  >(row.excludeFeatures ?? []);

  if (!isOpen || !row.id) return null;

  return (
    <Modal
      open={isOpen}
      title={t("businesses.editFields.title")}
      description={t("businesses.editFields.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businesses.editFields.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="edit-biz-fields-form" disabled={isPending}>
            {isPending
              ? t("businesses.editFields.submitting")
              : t("businesses.editFields.submit")}
          </Button>
        </>
      }
    >
      <form
        id="edit-biz-fields-form"
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit({
            id: row.id,
            name: name.trim(),
            subdomain: subdomain.trim().toLowerCase() || null,
            includeFeatures,
            excludeFeatures,
          }).then(() => close());
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="biz-fields-name">{t("businesses.fields.businessName")}</Label>
          <Input
            id="biz-fields-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="biz-fields-sub">{t("businesses.fields.subdomain")}</Label>
          <Input
            id="biz-fields-sub"
            value={subdomain}
            onChange={(e) => setSubdomain(e.target.value.toLowerCase())}
          />
        </div>
        <FeaturePickers
          includeFeatures={includeFeatures}
          excludeFeatures={excludeFeatures}
          onIncludeChange={setIncludeFeatures}
          onExcludeChange={setExcludeFeatures}
        />
      </form>
    </Modal>
  );
}
