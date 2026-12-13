"use client";

import { useMemo, useState } from "react";
import { Cell, Label, Pie, PieChart } from "recharts";
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Shapes } from "lucide-react";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { SectionCard } from "@/components/SectionCard";
import { SegmentedControl } from "@/components/SegmentedControl";
import { InlineEmpty } from "@/components/EmptyState";
import { DeltaBadge } from "@/components/insights/DeltaBadge";
import { CategoryIcon, catColor, type CategoryView } from "@/lib/categories";
import { formatCompact, formatCurrency } from "@/lib/format";
import { pctChange, type CategoryRow } from "@/lib/expense-analytics";
import type { CategoryType } from "@shared/schema";

const OTHER_ID = "__other";
const MAX_SLICES = 6;
const chartConfig = {} satisfies ChartConfig;

interface CategoryBreakdownProps {
  expenseRows: CategoryRow[];
  incomeRows: CategoryRow[];
  resolve: (id: string, type: CategoryType) => CategoryView;
  /** e.g. "Nov" — null hides the comparison */
  prevLabel: string | null;
  onSelect: (id: string, type: CategoryType) => void;
}

export function CategoryBreakdown({ expenseRows, incomeRows, resolve, prevLabel, onSelect }: CategoryBreakdownProps) {
  const [side, setSide] = useState<CategoryType>("expense");
  const [showAll, setShowAll] = useState(false);
  const rows = side === "expense" ? expenseRows : incomeRows;
  const total = rows.reduce((s, r) => s + r.total, 0);

  // Donut: biggest slices keep their category colour; the tail folds into "Other"
  const slices = useMemo(() => {
    const head = rows.slice(0, rows.length > MAX_SLICES ? MAX_SLICES - 1 : MAX_SLICES);
    const tail = rows.slice(head.length);
    const list = head.map((r) => {
      const c = resolve(r.id, side);
      return { id: r.id, name: c.name, value: r.total, fill: catColor(c.color) };
    });
    if (tail.length) {
      list.push({
        id: OTHER_ID,
        name: `${tail.length} more`,
        value: tail.reduce((s, r) => s + r.total, 0),
        fill: "hsl(var(--muted-foreground) / 0.45)",
      });
    }
    return list;
  }, [rows, resolve, side]);

  const visibleRows = showAll ? rows : rows.slice(0, 6);

  return (
    <SectionCard
      title="By category"
      description={side === "expense" ? "Where your money goes" : "Where your money comes from"}
      icon={Shapes}
      iconTone="bg-violet/10 text-violet"
    >
      <SegmentedControl
        aria-label="Expense or income"
        size="sm"
        value={side}
        onChange={(v) => {
          setSide(v);
          setShowAll(false);
        }}
        options={[
          { value: "expense", label: "Spending", icon: ArrowUpRight, count: expenseRows.length },
          { value: "earning", label: "Income", icon: ArrowDownLeft, count: incomeRows.length },
        ]}
        className="mb-4"
      />

      {rows.length === 0 ? (
        <InlineEmpty>No {side === "expense" ? "spending" : "income"} in this period.</InlineEmpty>
      ) : (
        <div className="flex min-w-0 flex-col gap-5 md:flex-row md:items-start lg:flex-col lg:items-stretch">
          <ChartContainer config={chartConfig} className="mx-auto aspect-square h-[200px] w-[200px] shrink-0">
            <PieChart>
              <ChartTooltip
                content={({ active, payload }: any) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload;
                  return (
                    <div className="rounded-xl border bg-popover px-3 py-2 text-xs shadow-lg">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: p.fill }} />
                        {p.name}
                      </div>
                      <div className="num mt-1 text-muted-foreground">
                        {formatCurrency(p.value)} · {total ? Math.round((p.value / total) * 100) : 0}%
                      </div>
                    </div>
                  );
                }}
              />
              <Pie
                data={slices}
                dataKey="value"
                nameKey="name"
                innerRadius={64}
                outerRadius={94}
                paddingAngle={slices.length > 1 ? 2 : 0}
                cornerRadius={4}
                strokeWidth={0}
                onClick={(d: any) => {
                  const id = d?.payload?.id ?? d?.id;
                  if (id && id !== OTHER_ID) onSelect(id, side);
                  else if (id === OTHER_ID) setShowAll(true);
                }}
                className="cursor-pointer"
              >
                {slices.map((s) => (
                  <Cell key={s.id} fill={s.fill} />
                ))}
                <Label
                  content={({ viewBox }) => {
                    if (!viewBox || !("cx" in viewBox)) return null;
                    const cx = viewBox.cx ?? 0;
                    const cy = viewBox.cy ?? 0;
                    return (
                      <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
                        <tspan x={cx} y={cy - 8} className="fill-foreground text-xl font-extrabold">
                          ₹{formatCompact(total)}
                        </tspan>
                        <tspan x={cx} y={cy + 14} className="fill-muted-foreground text-[11px] font-medium">
                          {rows.length} {rows.length === 1 ? "category" : "categories"}
                        </tspan>
                      </text>
                    );
                  }}
                />
              </Pie>
            </PieChart>
          </ChartContainer>

          <ul className="w-full min-w-0 flex-1 space-y-1">
            {visibleRows.map((r) => {
              const c = resolve(r.id, side);
              const change = prevLabel ? pctChange(r.total, r.prevTotal) : null;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(r.id, side)}
                    className="flex w-full min-w-0 items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-accent/60 active:bg-accent"
                    data-testid={`category-row-${r.id}`}
                  >
                    <CategoryIcon category={c} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.name}</span>
                        <span className="num shrink-0 text-sm font-bold">{formatCurrency(r.total)}</span>
                      </div>
                      <div className="mt-1.5 flex min-w-0 items-center gap-2">
                        <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.max(2, r.share)}%`, backgroundColor: catColor(c.color) }}
                          />
                        </div>
                        <span className="num w-9 shrink-0 text-right text-[11px] font-semibold text-muted-foreground">
                          {Math.round(r.share)}%
                        </span>
                        {prevLabel &&
                          (change !== null ? (
                            <DeltaBadge value={change} upIsGood={side === "earning"} />
                          ) : r.prevTotal === 0 ? (
                            <span className="shrink-0 rounded-full bg-info/10 px-1.5 py-0.5 text-[10px] font-bold leading-none text-info">
                              NEW
                            </span>
                          ) : null)}
                      </div>
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">
                        {r.count} {r.count === 1 ? "entry" : "entries"}
                        {prevLabel && r.prevTotal > 0 && <> · {formatCurrency(r.prevTotal)} in {prevLabel}</>}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" />
                  </button>
                </li>
              );
            })}
            {rows.length > 6 && (
              <li>
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="mt-1 w-full rounded-xl py-2 text-center text-xs font-semibold text-primary hover:bg-primary/5"
                >
                  {showAll ? "Show less" : `Show all ${rows.length} categories`}
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
    </SectionCard>
  );
}
