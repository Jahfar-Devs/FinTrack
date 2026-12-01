"use client";

import { useMemo } from "react";
import { format } from "date-fns";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { BarChart3 } from "lucide-react";
import { SectionCard } from "@/components/SectionCard";
import { InlineEmpty } from "@/components/EmptyState";
import { formatCompact, formatCurrency } from "@/lib/format";
import type { DailyExpense } from "@shared/schema";

const chartConfig = {
  previous: { label: "Previous", color: "hsl(var(--chart-3))" },
  current: { label: "Current", color: "hsl(var(--chart-1))" },
} satisfies ChartConfig;

const monthName = (ym: string) => {
  if (!/^\d{4}-\d{2}$/.test(ym)) return ym;
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
};

interface SpendingComparisonChartProps {
  months: DailyExpense[];
}

export function SpendingComparisonChart({ months }: SpendingComparisonChartProps) {
  const { data, currentLabel, previousLabel } = useMemo(() => {
    // local month (toISOString gave the UTC month, wrong on the 1st before 05:30 IST)
    const currentYm = format(new Date(), "yyyy-MM");
    // Guard against documents where `month` might be undefined/null
    const valid = months.filter((m) => typeof m.month === "string" && m.month.length > 0);
    const sorted = [...valid].sort((a, b) => a.month.localeCompare(b.month));
    const currentIdx = sorted.findIndex((m) => m.month === currentYm);

    const current = currentIdx >= 0 ? sorted[currentIdx] : sorted[sorted.length - 1];
    const previous =
      currentIdx > 0
        ? sorted[currentIdx - 1]
        : sorted.length >= 2 && currentIdx === -1
        ? sorted[sorted.length - 2]
        : undefined;

    const currentLbl = current ? monthName(current.month) : "Current";
    const previousLbl = previous ? monthName(previous.month) : "Previous";

    return {
      currentLabel: currentLbl,
      previousLabel: previousLbl,
      data: [
        {
          category: "Spending",
          previous: previous?.monthlyTotal ?? 0,
          current: current?.monthlyTotal ?? 0,
        },
        {
          category: "Earning",
          previous: (previous?.monthlyEarnings ?? 0) + (previous?.salaryCredited ?? 0),
          current: (current?.monthlyEarnings ?? 0) + (current?.salaryCredited ?? 0),
        },
      ],
    };
  }, [months]);

  const empty =
    data[0].previous === 0 && data[0].current === 0 && data[1].previous === 0 && data[1].current === 0;

  return (
    <SectionCard
      title="Monthly Comparison"
      description={`${previousLabel} vs ${currentLabel}`}
      icon={BarChart3}
    >
      {empty ? (
        <InlineEmpty>No data available yet.</InlineEmpty>
      ) : (
        <ChartContainer config={chartConfig} className="aspect-auto h-[230px] w-full">
          <BarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barGap={6}>
            <CartesianGrid vertical={false} strokeDasharray="4 4" className="stroke-border" />
            <XAxis dataKey="category" tickLine={false} axisLine={false} tickMargin={10} fontSize={12} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={44}
              fontSize={11}
              tickFormatter={(v) => formatCompact(Number(v))}
            />
            <ChartTooltip
              cursor={{ radius: 8 }}
              content={<ChartTooltipContent formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">{chartConfig[name as keyof typeof chartConfig]?.label ?? name}</span>
                  <span className="num font-semibold">{formatCurrency(Number(value))}</span>
                </div>
              )} />}
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="previous" fill="var(--color-previous)" radius={[8, 8, 4, 4]} maxBarSize={56} />
            <Bar dataKey="current" fill="var(--color-current)" radius={[8, 8, 4, 4]} maxBarSize={56} />
          </BarChart>
        </ChartContainer>
      )}
    </SectionCard>
  );
}
