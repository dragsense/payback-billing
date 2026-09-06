import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Loader2, SearchIcon } from "lucide-react";
import {
  ESearchModule,
  type IGlobalSearchResponse,
  type IGlobalSearchResultItem,
} from "@payback-billing/contracts";
import { Input } from "~/components/ui/input";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "~/components/ui/popover";
import { APP_ROUTES } from "~/config/routes.config";
import { globalSearchOps } from "~/features/global-search";
import { useDebouncedValue, useI18n } from "~/hooks";
import type { TranslationKey } from "~/locales";
import { useOp } from "~/ops";
import { cn } from "~/lib/utils";

const MIN_QUERY_LENGTH = 2;

const GROUPS: Array<{
  module: ESearchModule;
  labelKey: TranslationKey;
  href: (item: IGlobalSearchResultItem) => string;
}> = [
  {
    module: ESearchModule.BUSINESS,
    labelKey: "globalSearch.groups.business",
    href: (item) => APP_ROUTES.BUSINESS_DETAIL.replace(":id", item.id),
  },
  {
    module: ESearchModule.CLIENTS,
    labelKey: "globalSearch.groups.clients",
    href: (item) => APP_ROUTES.CLIENT_DETAIL.replace(":id", item.id),
  },
  {
    module: ESearchModule.CLIENT_SUBSCRIPTIONS,
    labelKey: "globalSearch.groups.clientSubscriptions",
    href: (item) =>
      APP_ROUTES.CLIENT_DETAIL.replace(":id", item.meta?.clientId ?? item.id),
  },
  {
    module: ESearchModule.STAFF,
    labelKey: "globalSearch.groups.staff",
    href: (item) => `${APP_ROUTES.STAFF}?search=${encodeURIComponent(item.title)}`,
  },
  {
    module: ESearchModule.SUBSCRIPTIONS,
    labelKey: "globalSearch.groups.subscriptions",
    href: (item) =>
      `${APP_ROUTES.SUBSCRIPTIONS}?search=${encodeURIComponent(item.title)}`,
  },
  {
    module: ESearchModule.BILLINGS,
    labelKey: "globalSearch.groups.billings",
    href: (item) => `${APP_ROUTES.BILLINGS}?search=${encodeURIComponent(item.title)}`,
  },
];

export function GlobalSearch() {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const debounced = useDebouncedValue(text.trim(), 300);
  const searchOp = useOp(globalSearchOps, "search");

  useEffect(() => {
    if (searchOp.kind === "query") {
      searchOp.setParams({ q: debounced });
    }
    // Only re-run when the debounced query text changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  if (searchOp.kind !== "query") return null;

  const isOpen = text.trim().length >= MIN_QUERY_LENGTH;
  const response = searchOp.data as IGlobalSearchResponse | undefined;
  const groupsWithResults = GROUPS.map((group) => ({
    ...group,
    items: response?.results[group.module] ?? [],
  })).filter((group) => group.items.length > 0);
  const hasAnyResults = groupsWithResults.length > 0;

  return (
    <Popover open={isOpen} onOpenChange={() => {}}>
      <PopoverAnchor asChild>
        <div className="relative w-40 sm:w-56 md:w-72">
          <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("globalSearch.placeholder")}
            className="h-9 pl-8"
          />
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-80 p-1"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {text.trim().length < MIN_QUERY_LENGTH ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">
            {t("globalSearch.minChars")}
          </p>
        ) : searchOp.isPending ? (
          <div className="flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t("globalSearch.loading")}
          </div>
        ) : !hasAnyResults ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">
            {t("globalSearch.empty")}
          </p>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {groupsWithResults.map((group, i) => (
              <div key={group.module} className={cn(i > 0 && "mt-1 border-t pt-1")}>
                <p className="px-2 py-1 text-xs font-medium text-muted-foreground">
                  {t(group.labelKey)}
                </p>
                {group.items.map((item) => (
                  <Link
                    key={item.id}
                    to={group.href(item)}
                    onClick={() => setText("")}
                    className="flex flex-col gap-0.5 rounded-md px-2 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
                  >
                    <span className="truncate font-medium">{item.title}</span>
                    {item.subtitle ? (
                      <span className="truncate text-xs text-muted-foreground">
                        {item.subtitle}
                      </span>
                    ) : null}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
