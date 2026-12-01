"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AppSidebar } from "@/components/AppSidebar";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { AppSplash } from "@/components/LoadingSpinner";
import { PWAInstallButton } from "@/components/PWAInstallButton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { findNav, getInitials } from "@/lib/nav";

/**
 * Responsive shell, driven by CSS breakpoints (no JS layout switch, so no
 * flash on load):
 *  - phones: sticky glass top bar + fixed bottom tab bar, document scrolling
 *  - tablet/desktop: sticky sidebar + sticky top bar
 */
function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const current = findNav(pathname);

  return (
    <div className="flex min-h-dvh w-full">
      <AppSidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass sticky top-0 z-30 border-b pt-safe">
          <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-3 px-4 sm:px-6 md:h-16 lg:px-8">
            {/* Mobile brand */}
            <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5 md:hidden">
              <img
                src="/logo.png"
                alt="FinTrack logo"
                className="h-9 w-9 shrink-0 rounded-xl bg-white object-contain p-0.5 shadow-sm ring-1 ring-border"
              />
              <span className="truncate text-[17px] font-bold tracking-tight">FinTrack</span>
            </Link>

            {/* Desktop breadcrumb */}
            <div className="hidden min-w-0 items-center gap-2 text-sm md:flex">
              <span className="text-muted-foreground">FinTrack</span>
              {current && (
                <>
                  <span className="text-muted-foreground/50">/</span>
                  <span className="truncate font-semibold">{current.title}</span>
                </>
              )}
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              <PWAInstallButton />
              <ThemeToggle />
              <Link
                href="/profile"
                aria-label="Profile"
                className="ml-0.5 rounded-full ring-offset-background transition-shadow hover:ring-2 hover:ring-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
              >
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="brand-gradient text-[11px] font-bold text-white">
                    {getInitials(user?.name)}
                  </AvatarFallback>
                </Avatar>
              </Link>
            </div>
          </div>
        </header>

        <main className="pb-nav flex-1">
          <div key={pathname} className="mx-auto w-full max-w-7xl min-w-0 animate-page-in">
            {children}
          </div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push("/");
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return <AppSplash />;
  }

  if (!isAuthenticated) {
    return null;
  }

  return <AppLayout>{children}</AppLayout>;
}
