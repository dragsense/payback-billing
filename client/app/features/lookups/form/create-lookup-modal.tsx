import { useEffect, useState } from "react";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isLookupKind } from "../api";
import { LOOKUP_TABS, lookupTabMeta, type LookupKind } from "../kinds";

const selectClass =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] disabled:opacity-50";

function kindFromPayload(payload: unknown): LookupKind {
  if (
    payload &&
    typeof payload === "object" &&
    "kind" in payload &&
    isLookupKind((payload as { kind: unknown }).kind)
  ) {
    return (payload as { kind: LookupKind }).kind;
  }
  return "hs-codes";
}

export function CreateLookupModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const defaultKind = kindFromPayload(payload);
  const [kind, setKind] = useState<LookupKind>(defaultKind);
  const [value, setValue] = useState("");
  const meta = lookupTabMeta(kind);

  useEffect(() => {
    if (!isOpen) return;
    setKind(kindFromPayload(payload));
    setValue("");
  }, [isOpen, payload]);

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t("lookups.create.title")}
      description={t("lookups.create.description")}
      onClose={() => {
        setValue("");
        close();
      }}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("lookups.create.failed")
          : null
      }
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setValue("");
              close();
            }}
          >
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="create-lookup-form"
            disabled={isPending || !value.trim()}
          >
            {isPending ? t("lookups.create.submitting") : t("lookups.create.submit")}
          </Button>
        </>
      }
    >
      <form
        id="create-lookup-form"
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit({ kind, value: value.trim() }).then(() => {
            setValue("");
            close();
          });
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="lookup-kind">{t("lookups.create.type")}</Label>
          <select
            id="lookup-kind"
            className={selectClass}
            value={kind}
            onChange={(e) => {
              if (isLookupKind(e.target.value)) setKind(e.target.value);
            }}
          >
            {LOOKUP_TABS.map((tab) => (
              <option key={tab.kind} value={tab.kind}>
                {t(tab.labelKey)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="lookup-value">{t(meta.valueLabelKey)}</Label>
          <Input
            id="lookup-value"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={kind === "rates" ? t("lookups.create.ratePlaceholder") : undefined}
            required
            autoFocus
          />
        </div>
      </form>
    </Modal>
  );
}
