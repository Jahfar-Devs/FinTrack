"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { format, parse } from "date-fns";
import {
  CalendarRange,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  Gauge,
  Lightbulb,
  PiggyBank,
  Receipt,
  Repeat,
  Shapes,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageContainer, PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { SegmentedControl } from "@/components/SegmentedControl";
import { EmptyState, InlineEmpty } from "@/components/EmptyState";
import { PageLoader } from "@/components/LoadingSpinner";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { DeltaBadge } from "@/components/insights/DeltaBadge";
import { CategoryBreakdown } from "@/components/insights/CategoryBreakdown";
import { MonthlyTrendChart } from "@/components/insights/MonthlyTrendChart";
import { SpendCalendar } from "@/components/insights/SpendCalendar";
import { CategoryDetailDialog } from "@/components/insights/CategoryDetailDialog";
import { api } from "@/lib/api";
import { cleanMonths } from "@/lib/expense-data";
import { formatCompact, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CategoryIcon, SALARY_ID, useExpenseCategories } from "@/lib/categories";
import {
  categoryBreakdown,
  comparableCutoff,
  dailyTotals,
  elapsedDays,
  firstAndLastDate,
  flattenMonths,
  inPeriod,
  longestNoSpendStreak,
  monthlySeries,
  pctChange,
  periodLabel,
  previousPeriod,
  shiftPeriod,
  summarize,
  topLabels,
  weekdayPattern,
  type FlatItem,
  type Period,
  type PeriodKind,
} from "@/lib/expense-analytics";
import type { CategoryType, DailyExpense } from "@shared/schema";

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ymd = (d: Date) => format(d, "yyyy-MM-dd");
const pretty = (date: string, f = "EEE, MMM d") => format(parse(date, "yyyy-MM-dd", new Date()), f);

export default function ExpenseInsightsPage() {
  const today = useMemo(() => new Date(), []);
  const thisMonth = format(today, "yyyy-MM");
  const thisYear = format(today, "yyyy");
  const [period, setPeriod] = useState<Period>({ kind: "month", key: thisMonth });
  const [calMonth, setCalMonth] = useState(thisMonth);
  const [detail, setDetail] = useState<{ id: string; type: CategoryType } | null>(null);

  // Deep link from the expenses page: /insights?month=YYYY-MM
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get("month");
    if (m && /^\d{4}-\d{2}$/.test(m)) setPeriod({ kind: "month", key: m });
  }, []);

  // Calendar follows the period (its own arrows still work)
  useEffect(() => {
    if (period.kind === "month") setCalMonth(period.key);
    else if (period.kind === "year") setCalMonth(period.key === thisYear ? thisMonth : `${period.key}-12`);
    else setCalMonth(thisMonth);
  }, [period, thisMonth, thisYear]);

  const { data: rawMonths, isLoading } = useQuery({
    queryKey: ["/api/expenses/months"],
    queryFn: () => api.get<DailyExpense[]>("/expenses/months"),
  });
  const months = useMemo(() => cleanMonths(rawMonths), [rawMonths]);
  const { categories, resolve, isLoading: categoriesLoading } = useExpenseCategories();

  const validIds = useMemo(() => new Set(categories.map((c) => c.id)), [categories]);
  const items = useMemo(() => flattenMonths(months, validIds), [months, validIds]);
  const { first: firstDate } = useMemo(() => firstAndLastDate(items), [items]);
  const byDay = useMemo(() => dailyTotals(items), [items]);
  // Salary as dated items, so the Monthly Salary drill-down can list it
  const salaryItems = useMemo<FlatItem[]>(
    () =>
      months
        .filter((m) => m.salaryCredited > 0)
        .map((m) => ({
          key: `salary-${m.month}`,
          date: `${m.month}-01`,
          month: m.month,
          purpose: "Salary credited",
          amount: m.salaryCredited,
          type: "earning",
          categoryId: SALARY_ID,
        })),
    [months]
  );

  const a = useMemo(() => {
    const prev = previousPeriod(period);
    const cutoff = comparableCutoff(period, today);
    // An in-progress period is compared with the same stretch of the previous one
    const compareItems = prev && cutoff ? items.filter((i) => !inPeriod(i.date, prev) || cutoff(i.date)) : items;
    const scoped = items.filter((i) => inPeriod(i.date, period));
    const summary = summarize(months, items, period, today, firstDate);
    const prevSummary = prev ? summarize(months, compareItems, prev, today, firstDate) : null;
    const prevAvg = prevSummary ? prevSummary.expense / Math.max(1, cutoff ? summary.daysElapsed : prevSummary.daysElapsed) : 0;
    const days = elapsedDays(period, today, firstDate);

    let topDay: { date: string; total: number } | null = null;
    for (const d of days) {
      const t = byDay.get(ymd(d))?.expense ?? 0;
      if (t > (topDay?.total ?? 0)) topDay = { date: ymd(d), total: t };
    }

    return {
      prev,
      prevLabel: prev
        ? cutoff
          ? `same days of ${periodLabel(prev, true)}`
          : periodLabel(prev, true)
        : null,
      prevShort: prev ? (prev.kind === "month" ? format(parse(prev.key, "yyyy-MM", new Date()), "MMM") : prev.key) : null,
      // "Nov 1–13" when comparing an in-progress period, else "Nov" / "2025"
      prevRange: prev
        ? prev.kind === "month"
          ? `${format(parse(prev.key, "yyyy-MM", new Date()), "MMM")}${cutoff ? ` 1–${today.getDate()}` : ""}`
          : `${prev.key}${cutoff ? ` to ${format(today, "MMM d")}` : ""}`
        : "",
      summary,
      prevSummary,
      deltas: prevSummary
        ? {
            expense: pctChange(summary.expense, prevSummary.expense),
            income: pctChange(summary.income, prevSummary.income),
            avg: pctChange(summary.avgPerDay, prevAvg),
          }
        : null,
      expenseRows: categoryBreakdown(months, compareItems, "expense", period),
      incomeRows: categoryBreakdown(months, compareItems, "earning", period),
      series: monthlySeries(months, period, today),
      weekdays: weekdayPattern(byDay, days),
      labels: topLabels(scoped),
      biggest: scoped.filter((i) => i.type === "expense").sort((x, y) => y.amount - x.amount).slice(0, 5),
      topDay,
      noSpendDays: days.filter((d) => !(byDay.get(ymd(d))?.expense)).length,
      streak: longestNoSpendStreak(byDay, days),
    };
  }, [period, today, items, months, firstDate, byDay]);

  if (isLoading || categoriesLoading) return <PageLoader />;

  const { summary: s } = a;
  const hasAnyData = items.length > 0 || salaryItems.length > 0;

  const changeKind = (kind: PeriodKind) => {
    if (kind === period.kind) return;
    if (kind === "all") setPeriod({ kind: "all", key: "all" });
    else if (kind === "year") setPeriod({ kind: "year", key: period.kind === "month" ? period.key.slice(0, 4) : thisYear });
    else setPeriod({ kind: "month", key: period.kind === "year" && period.key !== thisYear ? `${period.key}-12` : thisMonth });
  };
  const atLatest = period.kind === "all" || period.key >= (period.kind === "month" ? thisMonth : thisYear);

  // ── Smart highlights ──
  const highlights: { icon: LucideIcon; tone: string; text: React.ReactNode }[] = [];
  const topCat = a.expenseRows[0];
  if (topCat) {
    const c = resolve(topCat.id, "expense");
    highlights.push({
      icon: Crown,
      tone: "bg-warning/15 text-warning",
      text: (
        <>
          <b>{c.name}</b> is your biggest expense: {Math.round(topCat.share)}% of spending ({formatCurrency(topCat.total)}).
        </>
      ),
    });
  }
  if (a.prev) {
    const movers = a.expenseRows.map((r) => ({ r, diff: r.total - r.prevTotal })).sort((x, y) => y.diff - x.diff);
    const up = movers[0];
    if (up && up.diff > 0 && up.r.prevTotal > 0) {
      highlights.push({
        icon: TrendingUp,
        tone: "bg-destructive/10 text-destructive",
        text: (
          <>
            <b>{resolve(up.r.id, "expense").name}</b> is up {formatCurrency(up.diff)} vs {a.prevLabel}.
          </>
        ),
      });
    }
    // Categories that dropped (including to zero) since last period
    const cut = [...a.expenseRows.map((r) => ({ id: r.id, diff: r.total - r.prevTotal }))].sort((x, y) => x.diff - y.diff)[0];
    if (cut && cut.diff < 0) {
      highlights.push({
        icon: TrendingDown,
        tone: "bg-success/10 text-success",
        text: (
          <>
            You spent {formatCurrency(-cut.diff)} less on <b>{resolve(cut.id, "expense").name}</b> than {a.prevLabel}.
          </>
        ),
      });
    }
  }
  if (a.incomeRows[0]) {
    const r = a.incomeRows[0];
    highlights.push({
      icon: Wallet,
      tone: "bg-success/10 text-success",
      text: (
        <>
          Most income came from <b>{resolve(r.id, "earning").name}</b> ({Math.round(r.share)}%, {formatCurrency(r.total)}).
        </>
      ),
    });
  }
  if (a.topDay) {
    highlights.push({
      icon: Flame,
      tone: "bg-destructive/10 text-destructive",
      text: (
        <>
          Highest spending day: <b>{pretty(a.topDay.date)}</b> with {formatCurrency(a.topDay.total)}.
        </>
      ),
    });
  }
  const heavyDay = [...a.weekdays].sort((x, y) => y.avg - x.avg)[0];
  if (heavyDay && heavyDay.avg > 0) {
    highlights.push({
      icon: Repeat,
      tone: "bg-violet/10 text-violet",
      text: (
        <>
          <b>{WEEKDAY_NAMES[heavyDay.weekday]}s</b> cost the most, {formatCurrency(Math.round(heavyDay.avg))} on average.
        </>
      ),
    });
  }
  if (s.daysElapsed > 0 && s.expense > 0) {
    highlights.push({
      icon: Sparkles,
      tone: "bg-info/10 text-info",
      text: (
        <>
          <b>{a.noSpendDays}</b> no-spend {a.noSpendDays === 1 ? "day" : "days"}
          {a.streak > 1 && <>, longest streak {a.streak} days</>}.
        </>
      ),
    });
  }
  if (s.projected !== null && s.expense > 0) {
    const over = s.income > 0 && s.projected > s.income;
    highlights.push({
      icon: Gauge,
      tone: over ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary",
      text: (
        <>
          At this pace you'll spend about <b>{formatCurrency(s.projected)}</b> this month
          {s.income > 0 && (over ? ", more than your income." : `, leaving ${formatCurrency(s.income - s.projected)}.`)}
        </>
      ),
    });
  }

  const detailCategory = detail ? resolve(detail.id, detail.type) : null;
  const detailItems = detail
    ? detail.id === SALARY_ID
      ? salaryItems
      : items.filter((i) => i.type === detail.type && i.categoryId === detail.id)
    : [];
  const weekdayMax = Math.max(1, ...a.weekdays.map((w) => w.avg));

  return (
    <PageContainer>
      <PageHeader
        title="Insights"
        description="Where your money comes from and where it goes"
        icon={ChartColumn}
        iconTone="bg-primary/10 text-primary"
        data-testid="text-insights-title"
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/expenses/categories">
                <Shapes className="h-4 w-4" />
                Categories
              </Link>
            </Button>
            <Button variant="soft" asChild>
              <Link href="/expenses">
                <Wallet className="h-4 w-4" />
                Expenses
              </Link>
            </Button>
          </>
        }
      />

      {/* Period picker — sticks under the app bar while scrolling */}
      <div className="glass sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-4 border-b px-4 py-2.5 sm:-mx-6 sm:px-6 md:top-16 lg:-mx-8 lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <SegmentedControl
            aria-label="Period"
            size="sm"
            value={period.kind}
            onChange={changeKind}
            className="w-auto min-w-0 flex-1 sm:max-w-xs"
            options={[
              { value: "month", label: "Month" },
              { value: "year", label: "Year" },
              { value: "all", label: "All" },
            ]}
          />
          <div className="flex shrink-0 items-center">
            {period.kind !== "all" && (
              <Button variant="ghost" size="icon-sm" onClick={() => setPeriod(shiftPeriod(period, -1))} aria-label="Previous period">
                <ChevronLeft />
              </Button>
            )}
            <span className="min-w-[4.75rem] px-0.5 text-center text-[13px] font-bold" data-testid="text-period">
              {period.kind === "all"
                ? firstDate
                  ? `Since ${pretty(firstDate, "MMM ''yy")}`
                  : "All time"
                : periodLabel(period, true)}
            </span>
            {period.kind !== "all" && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setPeriod(shiftPeriod(period, 1))}
                disabled={atLatest}
                aria-label="Next period"
              >
                <ChevronRight />
              </Button>
            )}
          </div>
        </div>
      </div>

      {!hasAnyData ? (
        <Card>
          <EmptyState
            icon={ChartColumn}
            title="Nothing to analyse yet"
            description="Add a few expenses with categories and your insights will show up here."
          />
          <div className="-mt-8 flex justify-center pb-10">
            <Button asChild>
              <Link href="/expenses">Go to Expenses</Link>
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi
              label="Spent"
              value={formatCurrency(s.expense)}
              icon={TrendingDown}
              tone="bg-destructive/10 text-destructive"
              delta={a.deltas?.expense ?? null}
              sub={a.prevSummary && a.prevSummary.expense > 0 ? `${formatCurrency(a.prevSummary.expense)} in ${a.prevRange}` : `${s.entries} entries`}
            />
            <Kpi
              label="Income"
              value={formatCurrency(s.income)}
              icon={TrendingUp}
              tone="bg-success/10 text-success"
              delta={a.deltas?.income ?? null}
              upIsGood
              sub={s.salary > 0 ? `Salary ${formatCompact(s.salary)} + ${formatCompact(s.earnings)}` : `${formatCurrency(s.earnings)} earned`}
            />
            <Kpi
              label={s.net >= 0 ? "Saved" : "Overspent"}
              value={formatCurrency(Math.abs(s.net))}
              icon={PiggyBank}
              tone={s.net >= 0 ? "bg-primary/10 text-primary" : "bg-warning/15 text-warning"}
              sub={s.savingsRate !== null ? `${Math.round(s.savingsRate)}% of income kept` : "No income recorded"}
            />
            <Kpi
              label="Daily average"
              value={formatCurrency(Math.round(s.avgPerDay))}
              icon={CalendarRange}
              tone="bg-violet/10 text-violet"
              delta={a.deltas?.avg ?? null}
              sub={`over ${s.daysElapsed} ${s.daysElapsed === 1 ? "day" : "days"}`}
            />
          </div>

          {/* Savings meter */}
          {s.income > 0 && (
            <Card className="p-4">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-muted-foreground">Income used</span>
                <span className="num font-bold">
                  {Math.round((s.expense / s.income) * 100)}%
                  {s.projected !== null && s.expense > 0 && (
                    <span className="font-medium text-muted-foreground">
                      {" "}· projected {Math.round((s.projected / s.income) * 100)}%
                    </span>
                  )}
                </span>
              </div>
              <div className="relative mt-2.5 h-3 overflow-hidden rounded-full bg-muted">
                {s.projected !== null && (
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-foreground/10"
                    style={{ width: `${Math.min(100, (s.projected / s.income) * 100)}%` }}
                  />
                )}
                <div
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-spring",
                    s.expense / s.income >= 0.9 ? "bg-destructive" : s.expense / s.income >= 0.7 ? "bg-warning" : "bg-success"
                  )}
                  style={{ width: `${Math.min(100, (s.expense / s.income) * 100)}%` }}
                />
              </div>
            </Card>
          )}

          {/* Highlights */}
          {highlights.length > 0 && (
            <SectionCard title="Highlights" description={periodLabel(period)} icon={Lightbulb} iconTone="bg-warning/15 text-warning">
              <ul className="space-y-2">
                {highlights.slice(0, 7).map((h, i) => (
                  <li key={i} className="flex min-w-0 items-start gap-3 rounded-2xl bg-muted/40 p-3">
                    <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", h.tone)}>
                      <h.icon className="h-4 w-4" />
                    </span>
                    <p className="min-w-0 pt-1 text-[13px] leading-snug [&_b]:font-semibold">{h.text}</p>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          <div className="grid min-w-0 gap-5 lg:grid-cols-2 lg:items-start">
            <CategoryBreakdown
              expenseRows={a.expenseRows}
              incomeRows={a.incomeRows}
              resolve={resolve}
              prevLabel={a.prevShort}
              onSelect={(id, type) => setDetail({ id, type })}
            />
            <SpendCalendar month={calMonth} onMonthChange={setCalMonth} byDay={byDay} resolve={resolve} today={today} />
          </div>

          <MonthlyTrendChart
            data={a.series}
            selected={period.kind === "month" ? period.key : undefined}
            onSelectMonth={(m) => setPeriod({ kind: "month", key: m })}
          />

          <div className="grid min-w-0 gap-5 lg:grid-cols-2 lg:items-start">
            {/* Weekday rhythm */}
            <SectionCard title="Weekly rhythm" description="Average spend by day of week" icon={Repeat} iconTone="bg-violet/10 text-violet">
              {s.expense === 0 ? (
                <InlineEmpty>No spending in this period.</InlineEmpty>
              ) : (
                <div className="flex h-40 items-end gap-2">
                  {a.weekdays.map((w) => {
                    const isMax = w.avg === weekdayMax && w.avg > 0;
                    return (
                      <div key={w.weekday} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                        <span className={cn("num truncate text-[10px] font-semibold", isMax ? "text-foreground" : "text-muted-foreground")}>
                          {w.avg > 0 ? formatCompact(Math.round(w.avg)) : ""}
                        </span>
                        <div
                          className={cn("w-full max-w-10 rounded-t-[4px] transition-[height] duration-500 ease-spring", isMax ? "bg-violet" : "bg-violet/35")}
                          style={{ height: `${Math.max(w.avg > 0 ? 4 : 2, (w.avg / weekdayMax) * 78)}%` }}
                          title={`${WEEKDAY_NAMES[w.weekday]}: ${formatCurrency(Math.round(w.avg))} avg`}
                        />
                        <span className={cn("text-[11px]", isMax ? "font-bold" : "text-muted-foreground")}>{w.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </SectionCard>

            {/* Top labels */}
            <SectionCard title="Most spent on" description="Your top labels, merged across days" icon={Trophy} iconTone="bg-warning/15 text-warning">
              {a.labels.length === 0 ? (
                <InlineEmpty>No spending in this period.</InlineEmpty>
              ) : (
                <ol className="space-y-1">
                  {a.labels.map((l, i) => {
                    const c = resolve(l.categoryId, "expense");
                    return (
                      <li key={l.label} className="flex min-w-0 items-center gap-3 rounded-xl px-1 py-1.5">
                        <span className="num w-4 shrink-0 text-center text-xs font-bold text-muted-foreground">{i + 1}</span>
                        <CategoryIcon category={c} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{l.label}</p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {l.count}× · {c.name}
                          </p>
                        </div>
                        <span className="num shrink-0 text-sm font-semibold">{formatCurrency(l.total)}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </SectionCard>
          </div>

          {/* Biggest single expenses */}
          <SectionCard title="Biggest expenses" description="Largest single entries" icon={Receipt} iconTone="bg-destructive/10 text-destructive">
            {a.biggest.length === 0 ? (
              <InlineEmpty>No spending in this period.</InlineEmpty>
            ) : (
              <ul className="divide-y">
                {a.biggest.map((i) => {
                  const c = resolve(i.categoryId, "expense");
                  return (
                    <li key={i.key} className="flex min-w-0 items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                      <CategoryIcon category={c} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{i.purpose}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {pretty(i.date)} · {c.name}
                        </p>
                      </div>
                      <span className="num shrink-0 text-sm font-bold">{formatCurrency(i.amount)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>
        </>
      )}

      <CategoryDetailDialog
        open={!!detail}
        onOpenChange={(o) => !o && setDetail(null)}
        category={detailCategory}
        items={detailItems}
        period={period}
        sideTotal={detail?.type === "earning" ? s.income : s.expense}
        today={today}
      />
      <ScrollToTopButton stacked={false} />
    </PageContainer>
  );
}

function Kpi({
  label,
  value,
  icon: Icon,
  tone,
  sub,
  delta = null,
  upIsGood = false,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  tone: string;
  sub?: React.ReactNode;
  delta?: number | null;
  upIsGood?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-2xl border bg-card p-3.5 shadow-sm sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", tone)}>
          <Icon className="h-4 w-4" />
        </span>
        <DeltaBadge value={delta} upIsGood={upIsGood} />
      </div>
      <p className="mt-2.5 truncate text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="num truncate text-lg font-extrabold tracking-tight xs:text-xl sm:text-2xl" title={value}>
        {value}
      </p>
      {sub && <p className="num mt-0.5 truncate text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}
