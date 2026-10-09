import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { IBusinessPermission } from "@payback-billing/contracts";
import { CardPanel, EmptyState } from "~/components/layout-ui";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";
import { useI18n } from "~/hooks";
import { useOp, type QueryOpComponentProps } from "~/ops";

type Group = {
  resourceName: string;
  title: string;
  permissions: IBusinessPermission[];
};

/**
 * Every catalog permission, grouped by the module that owns it, each with a
 * switch for whether business admins are offered it in the role and staff
 * permission pickers. The module's own switch flips all of its permissions.
 */
export function BusinessPermissionsList({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const setAllowed = useOp(store, "setBusinessPermissionAccess");
  const permissions = (data as IBusinessPermission[] | undefined) ?? [];

  const groups = useMemo<Group[]>(() => {
    const term = search.trim().toLowerCase();
    const byResource = new Map<string, Group>();
    for (const permission of permissions) {
      if (
        term &&
        !permission.name.toLowerCase().includes(term) &&
        !permission.displayName.toLowerCase().includes(term) &&
        !permission.resourceDisplayName.toLowerCase().includes(term)
      ) {
        continue;
      }
      const group = byResource.get(permission.resourceName) ?? {
        resourceName: permission.resourceName,
        title: permission.resourceDisplayName,
        permissions: [],
      };
      group.permissions.push(permission);
      byResource.set(permission.resourceName, group);
    }
    return [...byResource.values()];
  }, [permissions, search]);

  if (setAllowed.kind !== "mutation") return null;
  const canEdit = setAllowed.allowed;
  const busy = setAllowed.isPending;
  const visibleCount = permissions.filter((p) => p.allowedForBusiness).length;

  const change = (permissionIds: string[], allowed: boolean) =>
    void setAllowed.run({ permissionIds, allowed }).catch(() => {});

  if (isPending && permissions.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("businessPermissions.loading")}
      </p>
    );
  }
  if (isError) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error
          ? error.message
          : t("businessPermissions.loadFailed")}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("businessPermissions.search")}
            aria-label={t("businessPermissions.search")}
            className="ps-8"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {t("businessPermissions.summary", {
            visible: visibleCount,
            total: permissions.length,
          })}
        </p>
      </div>

      {groups.length === 0 ? (
        <EmptyState title={t("businessPermissions.empty")} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.map((group) => {
            const shown = group.permissions.filter((p) => p.allowedForBusiness);
            const allVisible = shown.length === group.permissions.length;
            return (
              <CardPanel
                key={group.resourceName}
                title={group.title}
                description={t("businessPermissions.groupSummary", {
                  visible: shown.length,
                  total: group.permissions.length,
                })}
                action={
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    {t("businessPermissions.all")}
                    <Switch
                      checked={allVisible}
                      disabled={!canEdit || busy}
                      onCheckedChange={(checked) =>
                        change(
                          group.permissions.map((p) => p.id),
                          checked,
                        )
                      }
                    />
                  </label>
                }
              >
                <ul className="divide-y">
                  {group.permissions.map((permission) => (
                    <li
                      key={permission.id}
                      className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {permission.displayName}
                        </p>
                        <p className="truncate font-mono text-xs text-muted-foreground">
                          {permission.name}
                        </p>
                      </div>
                      <Switch
                        aria-label={t("businessPermissions.visibleLabel", {
                          name: permission.displayName,
                        })}
                        checked={permission.allowedForBusiness}
                        disabled={!canEdit || busy}
                        onCheckedChange={(checked) =>
                          change([permission.id], checked)
                        }
                      />
                    </li>
                  ))}
                </ul>
              </CardPanel>
            );
          })}
        </div>
      )}
    </div>
  );
}
