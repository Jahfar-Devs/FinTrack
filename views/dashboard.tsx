"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, parse } from "date-fns";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Plus,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { PageLoader } from "@/components/LoadingSpinner";
import { PageContainer } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { InlineEmpty } from "@/components/EmptyState";
import { Progress } from "@/components/ui/progress";
import { SpendingComparisonChart } from "@/components/charts/SpendingComparisonChart";
import { ConsolidatedChart } from "@/components/charts/ConsolidatedChart";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import type { DashboardStats, Goal, EMI, DailyExpense } from "@shared/schema";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const quickActions = [
  { label: "Expense", href: "/expenses", icon: Plus, tone: "bg-success/10 text-success" },
  { label: "EMI", href: "/emi", icon: CreditCard, tone: "bg-warning/15 text-warning" },
  { label: "Tasks", href: "/daily-tasks", icon: ClipboardCheck, tone: "bg-violet/10 text-violet" },
  { label: "Remind", href: "/reminders", icon: Bell, tone: "bg-info/10 text-info" },
];

export default function DashboardPage() {
  const { user } = useAuth();

  // The server clock is UTC, so it is told which month "now" is on this device.
  const currentMonth = format(new Date(), "yyyy-MM");
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["/api/dashboard/stats", currentMonth],
    queryFn: () => api.get<DashboardStats>(`/dashboard/stats?month=${currentMonth}`),
  });

  const { data: goals } = useQuery({
    queryKey: ["/api/goals"],
    queryFn: () => api.get<Goal[]>("/goals"),
  });

  const { data: emis } = useQuery({
    queryKey: ["/api/emis"],
    queryFn: () => api.get<EMI[]>("/emis"),
  });

  const { data: expenseMonths, isLoading: monthsLoading } = useQuery({
    queryKey: ["/api/expenses/months"],
    queryFn: () => api.get<DailyExpense[]>("/expenses/months"),
  });

  // Latest five days with entries, across months (newest first)
  const recentDays = useMemo(() => {
    const days = (expenseMonths || []).flatMap((m) => m.days || []);
    return days
      .filter((d) => d.items?.length)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [expenseMonths]);

  if (statsLoading || monthsLoading) {
    return <PageLoader />;
  }

  const pendingGoals = goals?.filter((g) => g.status === "pending") || [];
  const activeEmis = emis?.filter((e) => e.remainingAmount > 0) || [];

  const income = (stats?.salaryCredited || 0) + (stats?.monthlyEarnings || 0);
  const spent = stats?.totalExpenses || 0;
  const spentPct = income > 0 ? Math.min(100, Math.round((spent / income) * 100)) : 0;
  const firstName = user?.name?.split(" ")[0] || "User";

  return (
    <PageContainer>
      {/* Greeting */}
      <div className="min-w-0">
        <p className="text-sm font-medium text-muted-foreground">{format(new Date(), "EEEE, d MMMM")}</p>
        <h1 className="mt-0.5 truncate text-[26px] font-extrabold tracking-tight sm:text-3xl" data-testid="text-dashboard-title">
          {greeting()}, {firstName}
        </h1>
      </div>

      {/* Hero balance + quick actions */}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="brand-gradient relative min-w-0 overflow-hidden rounded-3xl p-5 text-white shadow-lg sm:p-7">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full border-[28px] border-white/10" />
          <div className="pointer-events-none absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/10 blur-2xl" />

          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-white/80">Available balance</p>
              <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
                {format(new Date(), "MMM yyyy")}
              </span>
            </div>
            <p className="num mt-2 truncate text-[34px] font-extrabold leading-none tracking-tight sm:text-5xl">
              {formatCurrency(stats?.balance || 0)}
            </p>
            <p className="mt-2 text-xs text-white/70">After this month&apos;s expenses</p>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="min-w-0 rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/75">
                  <ArrowDownRight className="h-3.5 w-3.5" /> Income
                </div>
                <p className="num mt-1 truncate text-base font-bold sm:text-lg">{formatCurrency(income)}</p>
              </div>
              <div className="min-w-0 rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/75">
                  <ArrowUpRight className="h-3.5 w-3.5" /> Spent
                </div>
                <p className="num mt-1 truncate text-base font-bold sm:text-lg">{formatCurrency(spent)}</p>
              </div>
            </div>

            {income > 0 && (
              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-[11px] font-semibold text-white/80">
                  <span>{spentPct}% of income spent</span>
                  <span>{100 - spentPct}% left</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-white transition-[width] duration-700 ease-spring"
                    style={{ width: `${spentPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="grid min-w-0 grid-cols-2 gap-3 sm:gap-4">
          <StatCard
            title="Total Credit"
            value={formatCurrency(stats?.totalCredit || 0)}
            icon={TrendingUp}
            tone="success"
            description="Money to receive"
          />
          <StatCard
            title="Total Debit"
            value={formatCurrency(stats?.totalDebit || 0)}
            icon={TrendingDown}
            tone="danger"
            description="Money to pay"
          />
          <StatCard
            title="Pending Goals"
            value={stats?.pendingGoals ?? pendingGoals.length}
            icon={Target}
            tone="violet"
            description="This month"
          />
          <StatCard
            title="Active EMIs"
            value={stats?.activeEmis ?? activeEmis.length}
            icon={CreditCard}
            tone="warning"
            description="Ongoing payments"
          />
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-4 gap-2.5 sm:gap-4">
        {quickActions.map((a) => (
          <Link
            key={a.label}
            href={a.href}
            className="group flex min-w-0 flex-col items-center gap-2 rounded-2xl border bg-card px-1 py-3.5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-95 sm:flex-row sm:gap-3 sm:px-4"
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${a.tone}`}>
              <a.icon className="h-5 w-5" />
            </span>
            <span className="w-full truncate text-center text-xs font-semibold sm:text-left sm:text-sm">{a.label}</span>
          </Link>
        ))}
      </div>

      {/* Charts */}
      <div className="grid min-w-0 gap-4 sm:gap-5 lg:grid-cols-2">
        <SpendingComparisonChart months={expenseMonths || []} />
        <ConsolidatedChart months={expenseMonths || []} emis={emis || []} />
      </div>

      {/* Goals + EMIs */}
      <div className="grid min-w-0 gap-4 sm:gap-5 lg:grid-cols-2">
        <SectionCard
          title="Pending Goals"
          description="Your active monthly goals"
          icon={Target}
          iconTone="bg-violet/10 text-violet"
          action={<SeeAll href="/goals" />}
        >
          {pendingGoals.length === 0 ? (
            <InlineEmpty>No pending goals. Start by adding some!</InlineEmpty>
          ) : (
            <ul className="divide-y rounded-2xl border">
              {pendingGoals.slice(0, 5).map((goal) => (
                <li
                  key={goal.id}
                  className="flex min-w-0 items-center gap-3 px-3.5 py-3"
                  data-testid={`goal-item-${goal.id}`}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-violet" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{goal.goalName}</span>
                  <span className="shrink-0 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning">
                    Pending
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Active EMIs"
          description="Your ongoing EMI payments"
          icon={CreditCard}
          iconTone="bg-warning/15 text-warning"
          action={<SeeAll href="/emi" />}
        >
          {activeEmis.length === 0 ? (
            <InlineEmpty>No active EMIs. All caught up!</InlineEmpty>
          ) : (
            <ul className="space-y-2.5">
              {activeEmis.slice(0, 5).map((emi) => {
                const paid = emi.emiSchedule.filter((s) => s.status === "paid").length;
                const pct = emi.emiSchedule.length ? (paid / emi.emiSchedule.length) * 100 : 0;
                return (
                  <li
                    key={emi.id}
                    className="min-w-0 rounded-2xl border p-3.5"
                    data-testid={`emi-item-${emi.id}`}
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{emi.emiTitle}</p>
                        <p className="num text-xs text-muted-foreground">
                          {formatCurrency(emi.emiAmountPerMonth)}/month
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="num text-sm font-bold">{formatCurrency(emi.remainingAmount)}</p>
                        <p className="text-[11px] text-muted-foreground">remaining</p>
                      </div>
                    </div>
                    <Progress value={pct} className="mt-3 h-1.5" indicatorClassName="bg-warning" />
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      {/* Recent activity */}
      <SectionCard
        title="Recent Expenses"
        description="Your latest daily entries"
        icon={Wallet}
        iconTone="bg-success/10 text-success"
        action={<SeeAll href="/expenses" />}
      >
        {recentDays.length === 0 ? (
          <InlineEmpty>No expenses recorded yet. Start tracking!</InlineEmpty>
        ) : (
          <ul className="divide-y rounded-2xl border">
            {recentDays.map((day) => {
              const d = parse(day.date, "yyyy-MM-dd", new Date());
              return (
                <li key={day.date} className="flex min-w-0 items-center gap-3 px-3.5 py-3" data-testid={`expense-item-${day.date}`}>
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-muted leading-none">
                    <span className="text-[10px] font-semibold uppercase text-muted-foreground">{format(d, "MMM")}</span>
                    <span className="text-base font-bold">{format(d, "d")}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{format(d, "EEEE")}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {day.items.map((i) => i.purpose).join(", ")}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {day.dayTotal > 0 && (
                      <p className="num text-sm font-bold text-destructive">-{formatCurrency(day.dayTotal)}</p>
                    )}
                    {(day.dayEarnings ?? 0) > 0 && (
                      <p className="num text-sm font-bold text-success">+{formatCurrency(day.dayEarnings)}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </PageContainer>
  );
}

function SeeAll({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-0.5 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
    >
      See all <ChevronRight className="h-3.5 w-3.5" />
    </Link>
  );
}
