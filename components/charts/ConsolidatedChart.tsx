"use client";

import { useMemo } from "react";
import { format } from "date-fns";
import { Cell, Label, Pie, PieChart } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { PieChart as PieChartIcon } from "lucide-react";
import { SectionCard } from "@/components/SectionCard";
import { InlineEmpty } from "@/components/EmptyState";
import { formatCompact, formatCurrency } from "@/lib/format";
import type { DailyExpense, EMI } from "@shared/schema";

const chartConfig = {
  expenses: { label: "Expenses", color: "hsl(var(--chart-5))" },
  emi: { label: "EMI / Kuri", color: "hsl(var(--chart-4))" },
  balance: { label: "Balance", color: "hsl(var(--chart-2))" },
} satisfies ChartConfig;

const scheduleMonth = (item: { date?: string; month?: string }) => {
  const raw = item.date || item.month || "";
  return raw.substring(0, 7);
};

interface ConsolidatedChartProps {
  months: DailyExpense[];
  emis: EMI[];
}

export function ConsolidatedChart({ months, emis }: ConsolidatedChartProps) {
  const { data, total } = useMemo(() => {
    // local month (toISOString gave the UTC month, wrong on the 1st before 05:30 IST)
    const currentYm = format(new Date(), "yyyy-MM");
    const currentMonth = months.find((m) => m.month === currentYm);

    const expenses = currentMonth?.monthlyTotal ?? 0;
    const income = (currentMonth?.salaryCredited ?? 0) + (currentMonth?.monthlyEarnings ?? 0);

    const emiPaid = emis.reduce((sum, emi) => {
      const paidThisMonth = emi.emiSchedule
        .filter((s) => s.status === "paid" && scheduleMonth(s as any) === currentYm)
        .reduce((s, item) => s + item.amount, 0);
      return sum + paidThisMonth;
    }, 0);

    const balance = Math.max(0, income - expenses - emiPaid);

    const rows = [
      { key: "expenses", name: "Expenses", value: expenses, fill: chartConfig.expenses.color },
      { key: "emi", name: "EMI / Kuri", value: emiPaid, fill: chartConfig.emi.color },
      { key: "balance", name: "Balance", value: balance, fill: chartConfig.balance.color },
    ].filter((r) => r.value > 0);

    return { data: rows, total: rows.reduce((s, r) => s + r.value, 0) };
  }, [months, emis]);

  return (
    <SectionCard
      title="This Month's Flow"
      description="Where your money is going"
      icon={PieChartIcon}
      iconTone="bg-info/10 text-info"
    >
      {total === 0 ? (
        <InlineEmpty>No data for this month yet.</InlineEmpty>
      ) : (
        <div className="flex min-w-0 flex-col items-center gap-5 sm:flex-row sm:gap-6">
          <ChartContainer config={chartConfig} className="aspect-square h-[190px] w-[190px] shrink-0">
            <PieChart>
              <ChartTooltip
                content={<ChartTooltipContent hideLabel formatter={(value, name) => (
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="text-muted-foreground">{name}</span>
                    <span className="num font-semibold">{formatCurrency(Number(value))}</span>
                  </div>
                )} />}
              />
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={62}
                outerRadius={88}
                paddingAngle={data.length > 1 ? 3 : 0}
                cornerRadius={6}
                strokeWidth={0}
              >
                {data.map((entry) => (
                  <Cell key={entry.key} fill={entry.fill} />
                ))}
                <Label
                  content={({ viewBox }) => {
                    if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                      return (
                        <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                          <tspan x={viewBox.cx} y={(viewBox.cy || 0) - 6} className="fill-foreground text-xl font-extrabold">
                            ₹{formatCompact(total)}
                          </tspan>
                          <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 16} className="fill-muted-foreground text-[11px] font-medium">
                            Total
                          </tspan>
                        </text>
                      );
                    }
                    return null;
                  }}
                />
              </Pie>
            </PieChart>
          </ChartContainer>

          <ul className="w-full min-w-0 flex-1 space-y-2">
            {data.map((entry) => {
              const pct = total ? Math.round((entry.value / total) * 100) : 0;
              return (
                <li key={entry.key} className="flex min-w-0 items-center gap-3 rounded-xl bg-muted/50 px-3 py-2.5">
                  <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ backgroundColor: entry.fill }} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{entry.name}</span>
                  <span className="num shrink-0 text-xs text-muted-foreground">{pct}%</span>
                  <span className="num shrink-0 text-sm font-bold">{formatCurrency(entry.value)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </SectionCard>
  );
}
