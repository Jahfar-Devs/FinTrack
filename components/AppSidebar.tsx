"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { useMediaQuery } from "@/hooks/use-media-query";
import { NAV_GROUPS, findNav, getInitials, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "sidebar:collapsed";

/**
 * Desktop / tablet navigation.
 *  - md (768–1023px): compact icon rail
 *  - lg+: full sidebar, user can collapse it to the rail (remembered)
 * Hidden entirely below md — phones use MobileBottomNav.
 */
export function AppSidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const isLg = useMediaQuery("(min-width: 1024px)");
  const active = findNav(pathname);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {}
    const t = setTimeout(() => setMounted(true), 50);
    return () => clearTimeout(t);
  }, []);

  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(STORAGE_KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });
  };

  const rail = !isLg || collapsed;

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "group/sidebar sticky top-0 z-30 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex md:w-[4.75rem] lg:w-[16.5rem] lg:data-[collapsed=true]:w-[4.75rem]",
        mounted && "transition-[width] duration-300 ease-spring"
      )}
    >
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center gap-3 px-4 max-lg:justify-center group-data-[collapsed=true]/sidebar:justify-center max-lg:px-0 group-data-[collapsed=true]/sidebar:px-0">
        <img
          src="/logo.png"
          alt="FinTrack logo"
          className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-1 shadow-sm ring-1 ring-border"
        />
        <div className="min-w-0 flex-1 max-lg:hidden group-data-[collapsed=true]/sidebar:hidden">
          <p className="truncate text-[15px] font-bold leading-tight">FinTrack</p>
          <p className="truncate text-xs text-muted-foreground">Personal finance</p>
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-label="Collapse sidebar"
          data-testid="button-sidebar-toggle"
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground lg:flex lg:group-data-[collapsed=true]/sidebar:hidden"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {/* Nav */}
      <nav className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-3 py-3">
        {NAV_GROUPS.map((group, gi) => (
          <div key={group.label} className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/80 max-lg:hidden group-data-[collapsed=true]/sidebar:hidden">
              {group.label}
            </p>
            {gi > 0 && (
              <div className="mx-auto mb-2 hidden h-px w-6 bg-sidebar-border max-lg:block group-data-[collapsed=true]/sidebar:block" />
            )}
            {group.items.map((item) => (
              <SidebarLink
                key={item.url}
                item={item}
                isActive={active?.url === item.url}
                showTooltip={rail}
              />
            ))}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="shrink-0 space-y-2 border-t border-sidebar-border p-3">
        <button
          type="button"
          onClick={toggle}
          aria-label="Expand sidebar"
          className="mx-auto hidden h-10 w-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground lg:group-data-[collapsed=true]/sidebar:flex"
        >
          <PanelLeftOpen className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-3 rounded-2xl p-2 transition-colors max-lg:justify-center group-data-[collapsed=true]/sidebar:justify-center max-lg:p-0 group-data-[collapsed=true]/sidebar:p-0 lg:group-data-[collapsed=false]/sidebar:bg-sidebar-accent/60">
          <Link href="/profile" className="shrink-0" aria-label="Profile">
            <Avatar className="h-9 w-9">
              <AvatarFallback className="brand-gradient text-xs font-bold text-white">
                {getInitials(user?.name)}
              </AvatarFallback>
            </Avatar>
          </Link>
          <div className="min-w-0 flex-1 max-lg:hidden group-data-[collapsed=true]/sidebar:hidden">
            <p className="truncate text-sm font-semibold">{user?.name || "User"}</p>
            <p className="truncate text-xs text-muted-foreground">{user?.email || ""}</p>
          </div>
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            data-testid="button-logout"
            aria-label="Sign out"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive max-lg:hidden group-data-[collapsed=true]/sidebar:hidden"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => setLogoutModalOpen(true)}
          aria-label="Sign out"
          className="mx-auto hidden h-10 w-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive max-lg:flex group-data-[collapsed=true]/sidebar:flex"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      <ConfirmationModal
        open={logoutModalOpen}
        onOpenChange={setLogoutModalOpen}
        onConfirm={logout}
        variant="logout"
      />
    </aside>
  );
}

function SidebarLink({
  item,
  isActive,
  showTooltip,
}: {
  item: NavItem;
  isActive: boolean;
  showTooltip: boolean;
}) {
  const link = (
    <Link
      href={item.url}
      data-testid={`nav-${item.title.toLowerCase().replace(/\s/g, "-")}`}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "group/link relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
        "max-lg:mx-auto group-data-[collapsed=true]/sidebar:mx-auto max-lg:h-11 group-data-[collapsed=true]/sidebar:h-11 max-lg:w-11 group-data-[collapsed=true]/sidebar:w-11 max-lg:justify-center group-data-[collapsed=true]/sidebar:justify-center max-lg:px-0 group-data-[collapsed=true]/sidebar:px-0",
        isActive
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
      )}
    >
      {isActive && (
        <span className="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary max-lg:hidden group-data-[collapsed=true]/sidebar:hidden" />
      )}
      <item.icon className={cn("h-[18px] w-[18px] shrink-0", isActive && "stroke-[2.25]")} />
      <span className="truncate max-lg:hidden group-data-[collapsed=true]/sidebar:hidden">{item.title}</span>
    </Link>
  );

  if (!showTooltip) return link;

  return (
    <Tooltip delayDuration={100}>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.title}</TooltipContent>
    </Tooltip>
  );
}
