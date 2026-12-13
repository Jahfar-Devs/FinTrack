import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/** "▲ 12%" chip. Arrow + number carry the meaning; colour only reinforces it. */
export function DeltaBadge({
  value,
  upIsGood = false,
  className,
}: {
  value: number | null;
  upIsGood?: boolean;
  className?: string;
}) {
  if (value === null || !Number.isFinite(value)) return null;
  const up = value >= 0.5;
  const down = value <= -0.5;
  const good = up ? upIsGood : down ? !upIsGood : null;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  const pct = Math.abs(Math.round(value));
  return (
    <span
      className={cn(
        "num inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none",
        good === null ? "bg-muted text-muted-foreground" : good ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
        className
      )}
    >
      <Icon className="h-3 w-3" strokeWidth={2.6} />
      {pct > 999 ? ">999" : pct}%
    </span>
  );
}
