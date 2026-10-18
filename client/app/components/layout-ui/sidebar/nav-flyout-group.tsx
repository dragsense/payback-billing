import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ChevronRight, Folder } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { SidebarMenuButton, SidebarMenuItem } from "~/components/ui/sidebar";
import type { NavItem, NavItemGroup } from "~/config";
import { cn } from "~/lib/utils";
import { useI18n } from "~/hooks";

/** Grace period so the pointer can travel from the trigger into the flyout. */
const CLOSE_DELAY_MS = 150;
/** Links in the flyout read as links: pointer cursor and a hover highlight. */
const ITEM_CLASS =
  "cursor-pointer hover:bg-accent hover:text-accent-foreground";

type NavFlyoutGroupProps = {
  group: NavItemGroup;
  isItemActive: (item: NavItem) => boolean;
  /** Edge of the screen the sidebar sits on — the flyout opens away from it. */
  sidebarSide: "left" | "right";
};

function groupHasActive(
  group: NavItemGroup,
  isItemActive: (item: NavItem) => boolean,
): boolean {
  return (
    group.items.some(isItemActive) ||
    (group.groups ?? []).some((nested) => groupHasActive(nested, isItemActive))
  );
}

/** A nested nav group: icon button that opens its links in a hover flyout, any depth. */
export function NavFlyoutGroup({
  group,
  isItemActive,
  sidebarSide,
}: NavFlyoutGroupProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const Icon = group.icon ?? Folder;
  const label = t(group.groupTitleKey);

  const cancelClose = () => clearTimeout(closeTimer.current);
  const openNow = () => {
    cancelClose();
    setOpen(true);
  };
  const closeSoon = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };
  useEffect(() => cancelClose, []);

  const renderLinks = (target: NavItemGroup) => (
    <>
      {target.items.map((item) => {
        const ItemIcon = item.icon;
        const content = (
          <>
            {ItemIcon ? <ItemIcon /> : null}
            <span>{t(item.titleKey)}</span>
          </>
        );
        return (
          <DropdownMenuItem
            key={`${item.titleKey}-${item.url}`}
            asChild
            className={cn(
              ITEM_CLASS,
              isItemActive(item) && "bg-accent font-medium text-accent-foreground",
            )}
          >
            {item.external ? (
              <a href={item.url} target="_blank" rel="noreferrer">
                {content}
              </a>
            ) : (
              <Link to={item.url}>{content}</Link>
            )}
          </DropdownMenuItem>
        );
      })}
      {target.groups?.map((nested) => {
        const NestedIcon = nested.icon ?? Folder;
        return (
          <DropdownMenuSub key={nested.groupTitleKey}>
            <DropdownMenuSubTrigger className={ITEM_CLASS}>
              <NestedIcon />
              <span>{t(nested.groupTitleKey)}</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent
              className="min-w-48"
              onPointerEnter={cancelClose}
              onPointerLeave={closeSoon}
            >
              {renderLinks(nested)}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        );
      })}
    </>
  );

  return (
    <SidebarMenuItem>
      <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
        <DropdownMenuTrigger asChild>
          <SidebarMenuButton
            type="button"
            className="cursor-pointer"
            isActive={groupHasActive(group, isItemActive)}
            onPointerEnter={openNow}
            onPointerLeave={closeSoon}
          >
            <Icon />
            <span>{label}</span>
            <ChevronRight
              className={`ms-auto ${sidebarSide === "right" ? "rotate-180" : ""}`}
            />
          </SidebarMenuButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={sidebarSide === "right" ? "left" : "right"}
          align="start"
          sideOffset={6}
          className="min-w-48"
          onPointerEnter={cancelClose}
          onPointerLeave={closeSoon}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <DropdownMenuLabel className="text-xs text-muted-foreground">
            {label}
          </DropdownMenuLabel>
          {renderLinks(group)}
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
}
