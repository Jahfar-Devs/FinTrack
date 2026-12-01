import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: LucideIcon;
  /** Tailwind classes for the icon chip, e.g. "bg-success/10 text-success" */
  iconTone?: string;
  actions?: React.ReactNode;
  className?: string;
  "data-testid"?: string;
}

/** Large page title used at the top of every screen. */
export function PageHeader({
  title,
  description,
  icon: Icon,
  iconTone = "bg-primary/10 text-primary",
  actions,
  className,
  ...rest
}: PageHeaderProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="flex min-w-0 items-center gap-3.5">
        {Icon && (
          <span className={cn("hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl sm:flex", iconTone)}>
            <Icon className="h-6 w-6" />
          </span>
        )}
        <div className="min-w-0">
          <h1
            className="truncate text-[26px] font-extrabold leading-tight tracking-tight sm:text-3xl"
            data-testid={rest["data-testid"]}
          >
            {title}
          </h1>
          {description && (
            <p className="mt-0.5 text-sm text-muted-foreground sm:text-[15px]">{description}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Standard page padding + vertical rhythm. */
export function PageContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-5 px-4 py-5 sm:space-y-6 sm:px-6 sm:py-8 lg:px-8", className)}>
      {children}
    </div>
  );
}
