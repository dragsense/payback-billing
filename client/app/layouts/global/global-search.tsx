import { useState } from "react";
import { Link } from "react-router";
import { SearchIcon } from "lucide-react";
import type { IAuthUser } from "@payback-billing/contracts";
import { Input } from "~/components/ui/input";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "~/components/ui/popover";
import { getNavItems, type NavItem, type NavItemGroup } from "~/config";
import { useI18n } from "~/hooks";
import { useNavigationFlags } from "~/layouts/navigation/use-navigation-flags";

function flattenNav(groups: NavItemGroup[]): NavItem[] {
  return groups.flatMap((group) => [
    ...group.items,
    ...flattenNav(group.groups ?? []),
  ]);
}

/** Finds a page in the signed-in user's own sidebar — nothing else is searched. */
export function GlobalSearch({ user }: { user: IAuthUser }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const flags = useNavigationFlags();
  const query = text.trim().toLowerCase();
  const items = query
    ? flattenNav(getNavItems(user, flags)).filter((item) =>
        t(item.titleKey).toLowerCase().includes(query),
      )
    : [];

  return (
    <Popover open={items.length > 0} onOpenChange={() => {}}>
      <PopoverAnchor asChild>
        <div className="relative w-40 sm:w-56 md:w-72">
          <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("common.searchPages")}
            className="h-9 pl-8"
          />
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-72 p-1"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="max-h-96 overflow-y-auto">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.url}
                to={item.url}
                target={item.external ? "_blank" : undefined}
                onClick={() => setText("")}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
              >
                {Icon ? <Icon className="h-4 w-4 text-muted-foreground" /> : null}
                <span className="truncate">{t(item.titleKey)}</span>
              </Link>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
