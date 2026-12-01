import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface SectionCardProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: LucideIcon;
  iconTone?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

/** Card with a compact header row (icon chip, title, optional action). */
export function SectionCard({
  title,
  description,
  icon: Icon,
  iconTone = "bg-primary/10 text-primary",
  action,
  children,
  className,
  contentClassName,
}: SectionCardProps) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="flex min-w-0 items-center gap-3 p-4 sm:p-5">
        {Icon && (
          <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", iconTone)}>
            <Icon className="h-[18px] w-[18px]" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-bold leading-tight sm:text-base">{title}</h2>
          {description && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground sm:text-[13px]">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={cn("min-w-0 px-4 pb-4 sm:px-5 sm:pb-5", contentClassName)}>{children}</div>
    </Card>
  );
}
