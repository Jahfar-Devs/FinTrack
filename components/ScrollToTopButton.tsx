"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Floating "back to top" button, by default stacked above the page FAB. Appears once the
 * page has been scrolled past `threshold` pixels.
 */
export function ScrollToTopButton({
  threshold = 480,
  stacked = true,
}: {
  threshold?: number;
  /** sit above the page's FAB (false: take the FAB's spot on pages without one) */
  stacked?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onScroll = () => setVisible(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);

  if (!mounted) return null;

  return createPortal(
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Back to top"
      tabIndex={visible ? 0 : -1}
      data-testid="button-scroll-top"
      className={cn(
        "glass fixed z-40 flex h-11 w-11 items-center justify-center rounded-full border text-foreground shadow-lg transition-all duration-300 ease-spring active:scale-90",
        stacked ? "bottom-nav-offset-stack right-[1.375rem] sm:right-[1.875rem]" : "bottom-nav-offset right-4 sm:right-6",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
      )}
    >
      <ArrowUp className="h-5 w-5" strokeWidth={2.4} />
    </button>,
    document.body
  );
}
