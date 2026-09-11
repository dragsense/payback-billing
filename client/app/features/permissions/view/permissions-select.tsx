import type { IPermission } from "@payback-billing/contracts";
import { useEffect, useMemo } from "react";
import { MultiSelect } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";

/** The store must have this op picked in (see `permissionOpsCore`). */
export const PERMISSION_OPTIONS_OP = "listPermissionOptions";

type PermissionsSelectProps = {
  store: OpsStore;
  value: string[];
  onChange: (next: string[]) => void;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
};

/** Multi-select dropdown over the grantable permission catalog. */
export function PermissionsSelect({
  store,
  value,
  onChange,
  id,
  invalid,
  disabled,
}: PermissionsSelectProps) {
  const { t } = useI18n();
  const op = useOp(store, PERMISSION_OPTIONS_OP);

  useEffect(() => {
    if (op.kind === "query") op.setParams({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows =
    op.kind === "query" ? ((op.data as IPermission[] | undefined) ?? []) : [];
  const options = useMemo(
    () =>
      rows.map((row) => ({
        label: row.displayName,
        value: row.id,
        hint: row.name,
      })),
    [rows],
  );

  return (
    <MultiSelect
      id={id}
      options={options}
      value={value}
      onChange={onChange}
      invalid={invalid}
      disabled={disabled}
      loading={op.kind === "query" && op.isPending}
      placeholder={t("permissions.select")}
      emptyText={t("permissions.empty")}
    />
  );
}
