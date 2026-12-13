"use client";

import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { ChartColumn } from "lucide-react";
import { format, parse } from "date-fns";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { SectionCard } from "@/components/SectionCard";
import { InlineEmpty } from "@/components/EmptyState";
import { formatCompact, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MonthPoint } from "@/lib/expense-analytics";

const chartConfig = {
  income: { label: "Income", color: "hsl(var(--success))" },
  expense: { label: "Spent", color: "hsl(var(--destructive))" },
} satisfies ChartConfig;

const monthName = (m: string) => format(parse(m, "yyyy-MM", new Date()), "MMM yyyy");

interface MonthlyTrendChartProps {
  data: MonthPoint[];
  /** highlighted month (month view) */
  selected?: string;
  onSelectMonth: (month: string) => void;
}

export function MonthlyTrendChart({ data, selected, onSelectMonth }: MonthlyTrendChartProps) {
  const withData = data.filter((d) => d.income > 0 || d.expense > 0);
  // The running month is incomplete, so leave it out of the comparisons below
  const currentMonth = format(new Date(), "yyyy-MM");
  const complete = withData.filter((d) => d.month !== currentMonth);
  const basis = complete.length ? complete : withData;
  const avgSpend = basis.length ? basis.reduce((s, d) => s + d.expense, 0) / basis.length : 0;
  const best = basis.reduce<MonthPoint | null>((b, d) => (!b || d.net > b.net ? d : b), null);
  const heaviest = basis.reduce<MonthPoint | null>((b, d) => (!b || d.expense > b.expense ? d : b), null);
  // Long ranges scroll sideways instead of squashing the bars
  const minWidth = Math.max(data.length * 44, 0);

  return (
    <SectionCard
      title="Month by month"
      description="Income vs spending · tap a month to open it"
      icon={ChartColumn}
      iconTone="bg-primary/10 text-primary"
    >
      {withData.length === 0 ? (
        <InlineEmpty>No months with data in this range.</InlineEmpty>
      ) : (
        <>
          <div className="mb-2 flex items-center gap-4 text-xs font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px] bg-success" />
              Income
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px] bg-destructive" />
              Spent
            </span>
          </div>
          <div className="no-scrollbar -mx-1 overflow-x-auto px-1" dir="rtl">
            <div dir="ltr" style={{ minWidth }}>
              <ChartContainer config={chartConfig} className="aspect-auto h-[230px] w-full">
                <BarChart data={data} margin={{ top: 8, right: 4, left: -6, bottom: 0 }} barGap={2} barCategoryGap="22%">
                  <CartesianGrid vertical={false} strokeDasharray="4 4" className="stroke-border" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} interval={0} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={42}
                    fontSize={11}
                    tickFormatter={(v) => formatCompact(Number(v))}
                  />
                  <ChartTooltip
                    cursor={{ radius: 8 } as any}
                    content={({ active, payload }: any) => {
                      if (!active || !payload?.length) return null;
                      const p: MonthPoint = payload[0].payload;
                      return (
                        <div className="min-w-[10rem] rounded-xl border bg-popover px-3 py-2 text-xs shadow-lg">
                          <p className="mb-1.5 font-semibold">{monthName(p.month)}</p>
                          {[
                            ["Income", p.income, "bg-success"],
                            ["Spent", p.expense, "bg-destructive"],
                          ].map(([label, v, dot]) => (
                            <div key={label as string} className="flex items-center justify-between gap-4">
                              <span className="flex items-center gap-1.5 text-muted-foreground">
                                <span className={cn("h-2.5 w-2.5 rounded-[3px]", dot as string)} />
                                {label}
                              </span>
                              <span className="num font-semibold">{formatCurrency(v as number)}</span>
                            </div>
                          ))}
                          <div className="mt-1.5 flex items-center justify-between gap-4 border-t pt-1.5">
                            <span className="text-muted-foreground">{p.net >= 0 ? "Saved" : "Overspent"}</span>
                            <span className="num font-bold">{formatCurrency(Math.abs(p.net))}</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  {(["income", "expense"] as const).map((key) => (
                    <Bar
                      key={key}
                      dataKey={key}
                      fill={`var(--color-${key})`}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={22}
                      className="cursor-pointer"
                      onClick={(d: any) => {
                        const m = d?.payload?.month ?? d?.month;
                        if (m) onSelectMonth(m);
                      }}
                    >
                      {data.map((d) => (
                        <Cell key={d.month} fillOpacity={!selected || d.month === selected ? 1 : 0.35} />
                      ))}
                    </Bar>
                  ))}
                </BarChart>
              </ChartContainer>
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-3 gap-2 border-t pt-4">
            <div className="min-w-0">
              <dt className="truncate text-[11px] font-semibold text-muted-foreground">Avg / month</dt>
              <dd className="num mt-0.5 truncate text-sm font-bold">{formatCurrency(Math.round(avgSpend))}</dd>
            </div>
            <div className="min-w-0">
              <dt className="truncate text-[11px] font-semibold text-muted-foreground">Best saving</dt>
              <dd className="mt-0.5 truncate text-sm font-bold">{best ? format(parse(best.month, "yyyy-MM", new Date()), "MMM ''yy") : "—"}</dd>
              {best && <dd className="num truncate text-[11px] text-muted-foreground">{formatCurrency(best.net)}</dd>}
            </div>
            <div className="min-w-0">
              <dt className="truncate text-[11px] font-semibold text-muted-foreground">Heaviest month</dt>
              <dd className="mt-0.5 truncate text-sm font-bold">{heaviest ? format(parse(heaviest.month, "yyyy-MM", new Date()), "MMM ''yy") : "—"}</dd>
              {heaviest && <dd className="num truncate text-[11px] text-muted-foreground">{formatCurrency(heaviest.expense)}</dd>}
            </div>
          </dl>
        </>
      )}
    </SectionCard>
  );
}
