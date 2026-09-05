import { useEffect, useState } from "react";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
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
      title="Add lookup value"
      description="Lookup values are shared globally across businesses."
      onClose={() => {
        setValue("");
        close();
      }}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : "Create failed"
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
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-lookup-form"
            disabled={isPending || !value.trim()}
          >
            {isPending ? "Saving…" : "Create"}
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
          <Label htmlFor="lookup-kind">Type</Label>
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
                {tab.label}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="lookup-value">{meta.valueLabel}</Label>
          <Input
            id="lookup-value"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={kind === "rates" ? "e.g. 18" : undefined}
            required
            autoFocus
          />
        </div>
      </form>
    </Modal>
  );
}
