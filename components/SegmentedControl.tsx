"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SegmentOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: LucideIcon;
  count?: number;
  /** active style override, e.g. "bg-destructive text-white" */
  activeClassName?: string;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: SegmentOption<T>[];
  className?: string;
  size?: "sm" | "md";
  "aria-label"?: string;
}

/** iOS-style segmented control. Stretches to full width; never overflows. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
  size = "md",
  ...rest
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={rest["aria-label"]}
      className={cn(
        "flex w-full min-w-0 items-center gap-1 rounded-2xl bg-muted p-1",
        size === "md" ? "h-11" : "h-10",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "flex h-full min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] font-semibold transition-all duration-200 ease-spring",
              active
                ? opt.activeClassName ?? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {opt.icon && <opt.icon className="h-4 w-4 shrink-0" />}
            <span className="truncate">{opt.label}</span>
            {typeof opt.count === "number" && (
              <span
                className={cn(
                  "num shrink-0 rounded-full px-1.5 text-[11px] font-bold leading-5",
                  active && !opt.activeClassName ? "bg-primary/10 text-primary" : "bg-foreground/5"
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
