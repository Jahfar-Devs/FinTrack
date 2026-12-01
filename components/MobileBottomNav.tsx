"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, LogOut, Moon, MoreHorizontal, Sun } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { ALL_NAV, PRIMARY_URLS, findNav, getInitials } from "@/lib/nav";
import { cn } from "@/lib/utils";

const primaryItems = PRIMARY_URLS.map((u) => ALL_NAV.find((i) => i.url === u)!);
const moreItems = ALL_NAV.filter((i) => !PRIMARY_URLS.includes(i.url) && i.url !== "/profile");

export function MobileBottomNav() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [moreOpen, setMoreOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const active = findNav(pathname);
  const isMoreActive = !!active && !PRIMARY_URLS.includes(active.url);

  return (
    <>
      <nav
        aria-label="Primary"
        className="glass fixed inset-x-0 bottom-0 z-40 border-t pb-safe md:hidden"
      >
        <div className="mx-auto grid h-[var(--nav-h)] max-w-lg grid-cols-5 px-1">
          {primaryItems.map((item) => {
            const isActive = active?.url === item.url;
            return (
              <Link
                key={item.url}
                href={item.url}
                aria-current={isActive ? "page" : undefined}
                className="group flex flex-col items-center justify-center gap-1"
                data-testid={`mobilenav-${item.short.toLowerCase()}`}
              >
                <span
                  className={cn(
                    "flex h-8 w-14 items-center justify-center rounded-full transition-all duration-300 ease-spring",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground group-active:scale-90"
                  )}
                >
                  <item.icon className={cn("h-[22px] w-[22px]", isActive && "stroke-[2.3]")} />
                </span>
                <span
                  className={cn(
                    "text-[11px] leading-none transition-colors",
                    isActive ? "font-bold text-primary" : "font-medium text-muted-foreground"
                  )}
                >
                  {item.short}
                </span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="group flex flex-col items-center justify-center gap-1"
            data-testid="mobilenav-more"
            aria-label="More pages"
          >
            <span
              className={cn(
                "flex h-8 w-14 items-center justify-center rounded-full transition-all duration-300 ease-spring",
                isMoreActive ? "bg-primary/10 text-primary" : "text-muted-foreground group-active:scale-90"
              )}
            >
              {isMoreActive && active ? (
                <active.icon className="h-[22px] w-[22px] stroke-[2.3]" />
              ) : (
                <MoreHorizontal className="h-[22px] w-[22px]" />
              )}
            </span>
            <span
              className={cn(
                "max-w-full truncate px-1 text-[11px] leading-none",
                isMoreActive ? "font-bold text-primary" : "font-medium text-muted-foreground"
              )}
            >
              {isMoreActive && active ? active.short : "More"}
            </span>
          </button>
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="md:hidden">
          <SheetHeader className="mb-4 pr-10 text-left">
            <SheetTitle>Menu</SheetTitle>
            <SheetDescription className="sr-only">All FinTrack pages and account options</SheetDescription>
          </SheetHeader>

          <Link
            href="/profile"
            onClick={() => setMoreOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-2xl border p-3 transition-colors active:bg-accent",
              active?.url === "/profile" ? "border-primary/30 bg-primary/5" : "bg-muted/40"
            )}
            data-testid="mobilenav-more-profile"
          >
            <Avatar className="h-11 w-11">
              <AvatarFallback className="brand-gradient text-sm font-bold text-white">
                {getInitials(user?.name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold">{user?.name || "User"}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email || ""}</p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>

          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {moreItems.map((item) => {
              const isActive = active?.url === item.url;
              return (
                <Link
                  key={item.url}
                  href={item.url}
                  onClick={() => setMoreOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-3.5 text-center transition-all active:scale-95",
                    isActive ? "border-primary/40 bg-primary/5" : "bg-card hover:bg-accent"
                  )}
                  data-testid={`mobilenav-more-${item.short.toLowerCase()}`}
                >
                  <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", item.tone)}>
                    <item.icon className="h-5 w-5" />
                  </span>
                  <span
                    className={cn(
                      "w-full truncate text-xs",
                      isActive ? "font-bold text-primary" : "font-semibold"
                    )}
                  >
                    {item.short}
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="mt-4 overflow-hidden rounded-2xl border">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors active:bg-accent"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted">
                {theme === "dark" ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
              </span>
              <span className="flex-1 text-sm font-semibold">Appearance</span>
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold capitalize text-muted-foreground">
                {theme}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setLogoutModalOpen(true);
              }}
              className="flex w-full items-center gap-3 border-t px-4 py-3.5 text-left text-destructive transition-colors active:bg-destructive/5"
              data-testid="mobilenav-logout"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-destructive/10">
                <LogOut className="h-[18px] w-[18px]" />
              </span>
              <span className="flex-1 text-sm font-semibold">Sign out</span>
            </button>
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmationModal
        open={logoutModalOpen}
        onOpenChange={setLogoutModalOpen}
        onConfirm={logout}
        variant="logout"
      />
    </>
  );
}
