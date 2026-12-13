"use client";

import { useMemo, useState } from "react";
import { addMonths, format, parse } from "date-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CategoryIcon, catColor, type CategoryView } from "@/lib/categories";
import { formatCompact, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { inPeriod, periodLabel, type FlatItem, type Period } from "@/lib/expense-analytics";

interface CategoryDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: CategoryView | null;
  /** All items of this category, any date (salary included as synthetic items). */
  items: FlatItem[];
  period: Period;
  /** Total of the same side in the period, for the share figure. */
  sideTotal: number;
  today: Date;
}

const PAGE = 30;

export function CategoryDetailDialog({ open, onOpenChange, category, items, period, sideTotal, today }: CategoryDetailDialogProps) {
  const [limit, setLimit] = useState(PAGE);

  const data = useMemo(() => {
    const scoped = items.filter((i) => inPeriod(i.date, period)).sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount);
    const total = scoped.reduce((s, i) => s + i.amount, 0);
    const largest = scoped.reduce<FlatItem | null>((m, i) => (!m || i.amount > m.amount ? i : m), null);

    // Six months ending at the period's last month (or this month)
    const anchor =
      period.kind === "month"
        ? parse(period.key, "yyyy-MM", new Date())
        : period.kind === "year" && period.key !== format(today, "yyyy")
        ? parse(`${period.key}-12`, "yyyy-MM", new Date())
        : today;
    const trend = Array.from({ length: 6 }, (_, i) => {
      const m = format(addMonths(anchor, i - 5), "yyyy-MM");
      return { month: m, total: items.filter((it) => it.month === m).reduce((s, it) => s + it.amount, 0) };
    });

    const groups: { date: string; items: FlatItem[] }[] = [];
    for (const i of scoped) {
      const g = groups[groups.length - 1];
      if (g && g.date === i.date) g.items.push(i);
      else groups.push({ date: i.date, items: [i] });
    }
    return { scoped, total, largest, trend, groups };
  }, [items, period, today]);

  if (!category) return null;
  const trendMax = Math.max(1, ...data.trend.map((t) => t.total));
  const color = catColor(category.color);
  let shown = 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setLimit(PAGE);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="flex-row items-center gap-3 space-y-0 pr-10 text-left">
          <CategoryIcon category={category} size="lg" />
          <div className="min-w-0">
            <DialogTitle className="truncate">{category.name}</DialogTitle>
            <DialogDescription>
              {periodLabel(period)} · {category.type === "expense" ? "Spending" : "Income"}
            </DialogDescription>
          </div>
        </DialogHeader>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { label: "Total", value: formatCurrency(data.total) },
            { label: "Share", value: `${sideTotal ? Math.round((data.total / sideTotal) * 100) : 0}%` },
            { label: "Avg / entry", value: formatCurrency(Math.round(data.scoped.length ? data.total / data.scoped.length : 0)) },
          ].map((s) => (
            <div key={s.label} className="min-w-0 rounded-2xl bg-muted/50 p-3">
              <p className="truncate text-[11px] font-semibold text-muted-foreground">{s.label}</p>
              <p className="num mt-0.5 truncate text-[15px] font-bold">{s.value}</p>
            </div>
          ))}
        </div>

        {/* 6-month trend */}
        <div className="mt-4 rounded-2xl border p-3">
          <p className="text-xs font-semibold text-muted-foreground">Last 6 months</p>
          <div className="mt-3 flex h-28 items-end gap-2">
            {data.trend.map((t) => {
              const active = period.kind === "month" ? t.month === period.key : t.month === format(today, "yyyy-MM");
              return (
                <div key={t.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <span className="num truncate text-[10px] font-semibold text-muted-foreground">
                    {t.total > 0 ? formatCompact(Math.round(t.total)) : ""}
                  </span>
                  <div
                    className="w-full max-w-9 rounded-t-[4px] transition-[height] duration-500 ease-spring"
                    style={{
                      height: `${Math.max(t.total > 0 ? 4 : 2, (t.total / trendMax) * 80)}%`,
                      backgroundColor: t.total > 0 ? color : "hsl(var(--muted))",
                      opacity: active || t.total === 0 ? 1 : 0.45,
                    }}
                  />
                  <span className={cn("text-[11px]", active ? "font-bold" : "text-muted-foreground")}>
                    {format(parse(t.month, "yyyy-MM", new Date()), "MMM")}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {data.largest && (
          <p className="mt-3 text-xs text-muted-foreground">
            Largest: <span className="font-semibold text-foreground">{data.largest.purpose}</span>{" "}
            <span className="num font-semibold text-foreground">{formatCurrency(data.largest.amount)}</span> on{" "}
            {format(parse(data.largest.date, "yyyy-MM-dd", new Date()), "MMM d")}
          </p>
        )}

        {/* Entries */}
        <div className="mt-4 space-y-3">
          {data.groups.length === 0 && (
            <p className="rounded-2xl border border-dashed py-6 text-center text-sm text-muted-foreground">No entries in this period.</p>
          )}
          {data.groups.map((g) => {
            if (shown >= limit) return null;
            const visible = g.items.slice(0, limit - shown);
            shown += visible.length;
            return (
              <div key={g.date}>
                <p className="mb-1 px-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  {format(parse(g.date, "yyyy-MM-dd", new Date()), category.id === "__salary" ? "MMMM yyyy" : "EEE, MMM d")}
                </p>
                <ul className="divide-y overflow-hidden rounded-2xl border">
                  {visible.map((i) => (
                    <li key={i.key} className="flex min-w-0 items-center gap-3 px-3 py-2.5">
                      <span className="min-w-0 flex-1 truncate text-sm">{i.purpose}</span>
                      <span className="num shrink-0 text-sm font-semibold">{formatCurrency(i.amount)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {data.scoped.length > limit && (
            <button
              type="button"
              onClick={() => setLimit((l) => l + PAGE)}
              className="w-full rounded-xl py-2.5 text-center text-xs font-semibold text-primary hover:bg-primary/5"
            >
              Show more ({data.scoped.length - limit} left)
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
