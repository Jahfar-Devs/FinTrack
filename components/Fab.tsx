"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Plus, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface FabProps {
  onClick: () => void;
  label: string;
  icon?: LucideIcon;
  /** show on desktop too (default: phones only, where the header button is hidden) */
  always?: boolean;
  "data-testid"?: string;
}

/**
 * Floating primary action. Portalled to <body> so no transformed ancestor can
 * trap it, and positioned to clear the mobile tab bar + home indicator.
 */
export function Fab({ onClick, label, icon: Icon = Plus, always = false, ...rest }: FabProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      data-testid={rest["data-testid"]}
      className={cn(
        "bottom-nav-offset fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-glow transition-transform duration-150 hover:bg-primary/90 active:scale-90 sm:right-6",
        !always && "md:hidden"
      )}
    >
      <Icon className="h-6 w-6" strokeWidth={2.4} />
    </button>,
    document.body
  );
}
