"use client";

import { useMemo, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  parse,
  startOfMonth,
} from "date-fns";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Crown, X } from "lucide-react";
import { SectionCard } from "@/components/SectionCard";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Button } from "@/components/ui/button";
import { CategoryIcon, type CategoryView } from "@/lib/categories";
import { formatCompact, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DayTotals } from "@/lib/expense-analytics";
import type { CategoryType } from "@shared/schema";

const WEEK = ["S", "M", "T", "W", "T", "F", "S"];
// Sequential single-hue ramp: share of the heat colour per level
const LEVEL_MIX = [0, 16, 34, 58, 88];

interface SpendCalendarProps {
  month: string; // YYYY-MM
  onMonthChange: (month: string) => void;
  byDay: Map<string, DayTotals>;
  resolve: (id: string, type: CategoryType) => CategoryView;
  today: Date;
}

export function SpendCalendar({ month, onMonthChange, byDay, resolve, today }: SpendCalendarProps) {
  const [mode, setMode] = useState<CategoryType>("expense");
  const [selected, setSelected] = useState<string | null>(null);
  const todayStr = format(today, "yyyy-MM-dd");
  const monthDate = parse(month, "yyyy-MM", new Date());
  const isFutureMonth = month > format(today, "yyyy-MM");

  const { cells, max, ranked, stats } = useMemo(() => {
    const md = parse(month, "yyyy-MM", new Date());
    const days = eachDayOfInterval({ start: startOfMonth(md), end: endOfMonth(md) });
    const values = days.map((d) => {
      const key = format(d, "yyyy-MM-dd");
      const t = byDay.get(key);
      return { key, date: d, value: t ? t[mode] : 0, future: key > todayStr };
    });
    const max = Math.max(0, ...values.map((v) => v.value));
    const ranked = values.filter((v) => v.value > 0).sort((a, b) => b.value - a.value);
    const past = values.filter((v) => !v.future);
    const total = past.reduce((s, v) => s + v.value, 0);
    return {
      cells: values,
      max,
      ranked,
      stats: {
        total,
        avg: past.length ? total / past.length : 0,
        zeroDays: past.filter((v) => v.value === 0).length,
        activeDays: past.filter((v) => v.value > 0).length,
      },
    };
  }, [month, byDay, mode, todayStr]);

  // sqrt scale so one huge day doesn't wash every other day out
  const level = (v: number) => (v <= 0 || max <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil(Math.sqrt(v / max) * 4))));
  const heat = mode === "expense" ? "hsl(var(--destructive))" : "hsl(var(--success))";
  const tint = (l: number) => (l === 0 ? undefined : `color-mix(in srgb, ${heat} ${LEVEL_MIX[l]}%, hsl(var(--card)))`);
  const topKey = ranked[0]?.key;
  const lead = getDay(startOfMonth(monthDate));
  const sel = selected ? byDay.get(selected) : undefined;
  const selItems = sel?.items.filter((i) => i.type === mode) ?? [];
  const selTotal = selItems.reduce((s, i) => s + i.amount, 0);

  const go = (dir: -1 | 1) => {
    setSelected(null);
    onMonthChange(format(addMonths(monthDate, dir), "yyyy-MM"));
  };

  return (
    <SectionCard
      title="Calendar"
      description={mode === "expense" ? "Darker days cost more" : "Darker days earned more"}
      icon={CalendarDays}
      iconTone="bg-warning/15 text-warning"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon-sm" onClick={() => go(-1)} aria-label="Previous month">
          <ChevronLeft />
        </Button>
        <p className="text-sm font-bold">{format(monthDate, "MMMM yyyy")}</p>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => go(1)}
          disabled={month >= format(today, "yyyy-MM")}
          aria-label="Next month"
        >
          <ChevronRight />
        </Button>
      </div>

      <SegmentedControl
        aria-label="Show spending or earnings"
        size="sm"
        value={mode}
        onChange={(v) => {
          setMode(v);
          setSelected(null);
        }}
        options={[
          { value: "expense", label: "Spent", icon: ArrowUpRight },
          { value: "earning", label: "Earned", icon: ArrowDownLeft },
        ]}
        className="mb-3"
      />

      <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="grid" aria-label={`${format(monthDate, "MMMM yyyy")} calendar`}>
        {WEEK.map((w, i) => (
          <div key={i} className="pb-1 text-center text-[11px] font-bold text-muted-foreground">
            {w}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {cells.map((c) => {
          const l = level(c.value);
          const isTop = c.key === topKey;
          const isToday = c.key === todayStr;
          const isSel = c.key === selected;
          return (
            <button
              key={c.key}
              type="button"
              disabled={c.future}
              onClick={() => setSelected(isSel ? null : c.key)}
              aria-label={`${format(c.date, "EEEE, MMMM d")}: ${c.value > 0 ? formatCurrency(c.value) : "nothing"}`}
              aria-pressed={isSel}
              className={cn(
                "relative flex aspect-square min-w-0 flex-col items-center justify-center rounded-xl text-center transition-transform active:scale-90 disabled:opacity-35",
                l === 0 && "bg-muted/50",
                l >= 3 ? "text-white" : "text-foreground",
                isToday && !isSel && "ring-2 ring-primary/60",
                isSel && "ring-2 ring-foreground ring-offset-1 ring-offset-card"
              )}
              style={{ backgroundColor: tint(l) }}
            >
              <span className={cn("text-[13px] font-bold leading-none", l === 0 && "text-muted-foreground")}>
                {format(c.date, "d")}
              </span>
              {c.value > 0 && (
                <span className="num mt-0.5 max-w-full truncate px-0.5 text-[9px] font-semibold leading-none opacity-90 sm:text-[10px]">
                  {formatCompact(c.value)}
                </span>
              )}
              {isTop && (
                <Crown
                  aria-label="Highest day"
                  className="absolute -right-1 -top-1.5 h-4 w-4 rotate-12 fill-warning text-warning drop-shadow-sm"
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] font-semibold text-muted-foreground">
        Less
        {[0, 1, 2, 3, 4].map((l) => (
          <span
            key={l}
            className={cn("h-3 w-3 rounded-[4px]", l === 0 && "bg-muted")}
            style={{ backgroundColor: tint(l) }}
          />
        ))}
        More
      </div>

      {/* Selected day */}
      {selected ? (
        <div className="mt-4 rounded-2xl border bg-muted/30 p-3 animate-fade-up">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{format(parse(selected, "yyyy-MM-dd", new Date()), "EEEE, MMM d")}</p>
              <p className="num text-xs text-muted-foreground">
                {selItems.length ? `${selItems.length} ${selItems.length === 1 ? "entry" : "entries"} · ${formatCurrency(selTotal)}` : "Nothing recorded"}
                {selected === topKey && " · highest this month"}
              </p>
            </div>
            <Button variant="ghost" size="icon-sm" onClick={() => setSelected(null)} aria-label="Close day">
              <X />
            </Button>
          </div>
          {selItems.length > 0 && (
            <ul className="mt-2 space-y-1">
              {[...selItems].sort((a, b) => b.amount - a.amount).map((i) => {
                const c = resolve(i.categoryId, i.type);
                return (
                  <li key={i.key} className="flex min-w-0 items-center gap-2.5 rounded-xl bg-card px-2.5 py-2">
                    <CategoryIcon category={c} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{i.purpose}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{c.name}</p>
                    </div>
                    <span className="num shrink-0 text-[13px] font-semibold">{formatCurrency(i.amount)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        !isFutureMonth && (
          <>
            <dl className="mt-4 grid grid-cols-3 gap-2 border-t pt-4">
              <div className="min-w-0">
                <dt className="truncate text-[11px] font-semibold text-muted-foreground">Daily avg</dt>
                <dd className="num mt-0.5 truncate text-sm font-bold">{formatCurrency(Math.round(stats.avg))}</dd>
              </div>
              <div className="min-w-0">
                <dt className="truncate text-[11px] font-semibold text-muted-foreground">
                  {mode === "expense" ? "Spend days" : "Earning days"}
                </dt>
                <dd className="num mt-0.5 truncate text-sm font-bold">{stats.activeDays}</dd>
              </div>
              <div className="min-w-0">
                <dt className="truncate text-[11px] font-semibold text-muted-foreground">
                  {mode === "expense" ? "No-spend days" : "No-income days"}
                </dt>
                <dd className="num mt-0.5 truncate text-sm font-bold">{stats.zeroDays}</dd>
              </div>
            </dl>

            {ranked.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold text-muted-foreground">
                  Top {mode === "expense" ? "spending" : "earning"} days · tap to see
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {ranked.slice(0, 3).map((r, idx) => (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => setSelected(r.key)}
                      className="min-w-0 rounded-2xl border bg-card p-2.5 text-left transition-colors hover:bg-accent/60 active:bg-accent"
                    >
                      <span className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground">
                        {idx === 0 && <Crown className="h-3 w-3 fill-warning text-warning" />}#{idx + 1}
                      </span>
                      <span className="mt-0.5 block truncate text-[13px] font-semibold">{format(r.date, "EEE d")}</span>
                      <span className="num block truncate text-xs font-bold">{formatCurrency(r.value)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )
      )}
    </SectionCard>
  );
}
