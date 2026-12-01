import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type Tone = "primary" | "success" | "danger" | "warning" | "info" | "violet" | "neutral";

export const toneChip: Record<Tone, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  danger: "bg-destructive/10 text-destructive",
  warning: "bg-warning/15 text-warning",
  info: "bg-info/10 text-info",
  violet: "bg-violet/10 text-violet",
  neutral: "bg-muted text-foreground",
};

export const toneText: Record<Tone, string> = {
  primary: "text-primary",
  success: "text-success",
  danger: "text-destructive",
  warning: "text-warning",
  info: "text-info",
  violet: "text-violet",
  neutral: "text-foreground",
};

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: React.ReactNode;
  tone?: Tone;
  /** colour the value itself with the tone */
  emphasize?: boolean;
  trend?: "up" | "down" | "neutral";
  className?: string;
}

export function StatCard({
  title,
  value,
  icon: Icon,
  description,
  tone = "primary",
  emphasize = false,
  className = "",
}: StatCardProps) {
  return (
    <div
      className={cn(
        "relative min-w-0 overflow-hidden rounded-2xl border bg-card p-3.5 shadow-sm transition-shadow hover:shadow-md sm:p-5",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-xs font-semibold leading-snug text-muted-foreground sm:text-[13px]">
          {title}
        </p>
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-9 sm:w-9", toneChip[tone])}>
          <Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
        </span>
      </div>
      <p
        className={cn(
          "num mt-2 truncate text-lg font-bold leading-tight tracking-tight xs:text-xl sm:mt-3 sm:text-2xl",
          emphasize && toneText[tone]
        )}
        title={typeof value === "string" ? value : undefined}
      >
        {value}
      </p>
      {description && (
        <p className="mt-1 truncate text-[11px] text-muted-foreground sm:text-xs">{description}</p>
      )}
    </div>
  );
}
