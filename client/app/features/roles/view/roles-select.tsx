import type { IPaginatedResponse, IRole } from "@payback-billing/contracts";
import { useEffect, useMemo } from "react";
import { MultiSelect } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useOp, type OpsStore } from "~/ops";

/** The store must have this op picked in (see `roleOpsCore`). */
export const ROLE_OPTIONS_OP = "listRoleOptions";

type RolesSelectProps = {
  store: OpsStore;
  value: string[];
  onChange: (next: string[]) => void;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
};

/** Multi-select dropdown over this business's roles. */
export function RolesSelect({
  store,
  value,
  onChange,
  id,
  invalid,
  disabled,
}: RolesSelectProps) {
  const { t } = useI18n();
  const op = useOp(store, ROLE_OPTIONS_OP);

  useEffect(() => {
    if (op.kind === "query") op.setParams({ page: 1, limit: 100 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const page =
    op.kind === "query"
      ? (op.data as IPaginatedResponse<IRole> | undefined)
      : undefined;
  const options = useMemo(
    () =>
      (page?.data ?? []).map((role) => ({
        label: role.name,
        value: role.id,
        hint: role.description ?? undefined,
      })),
    [page],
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
      placeholder={t("roles.select")}
      emptyText={t("roles.empty")}
    />
  );
}
