"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format, parse, startOfMonth, endOfMonth, isSameMonth } from "date-fns";
import {
  Plus,
  Trash2,
  Wallet,
  Calendar,
  IndianRupee,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownLeft,
  Landmark,
  Banknote,
  PieChart,
  Pencil,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  ChartColumn,
  Shapes,
  CalendarCheck,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { EmptyState } from "@/components/EmptyState";
import { PageLoader, LoadingSpinner } from "@/components/LoadingSpinner";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { PageContainer, PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { FormField } from "@/components/FormField";
import { Fab } from "@/components/Fab";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { CategoryPicker } from "@/components/expenses/CategoryPicker";
import { CategoryFormDialog } from "@/components/expenses/CategoryFormDialog";
import { CategoryIcon, buildCategoryMemory, catColor, useExpenseCategories } from "@/lib/categories";
import { cleanMonths } from "@/lib/expense-data";
import { useToast } from "@/hooks/use-toast";
import { api, ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CategoryType, DailyExpense, ExpenseItem } from "@shared/schema";

const expenseDayFormSchema = z.object({
  date: z.date(),
  items: z.array(
    z.object({
      purpose: z.string().min(1, "Purpose is required"),
      amount: z.number().min(0, "Amount must be positive"),
      type: z.enum(["expense", "earning"]),
      categoryId: z.string().optional(),
    })
  ).min(1, "At least one item is required"),
});

type ExpenseDayFormData = z.infer<typeof expenseDayFormSchema>;

function MoneyInput(props: React.ComponentProps<typeof Input>) {
  return (
    <div className="relative min-w-0 self-start">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
        ₹
      </span>
      <Input type="number" step="0.01" {...props} className={cn("num pl-8", props.className)} />
    </div>
  );
}

export default function ExpensesPage() {
  const [selectedMonth, setSelectedMonth] = useState<string>(format(new Date(), "yyyy-MM"));
  const [isDayDialogOpen, setIsDayDialogOpen] = useState(false);
  const [isSalaryDialogOpen, setIsSalaryDialogOpen] = useState(false);
  const [isBalanceDistributionDialogOpen, setIsBalanceDistributionDialogOpen] = useState(false);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [distPreview, setDistPreview] = useState<number | null>(null);
  const [deleteDayConfirm, setDeleteDayConfirm] = useState<{ open: boolean; date: string | null }>({ open: false, date: null });
  const [deleteItemConfirm, setDeleteItemConfirm] = useState<{ open: boolean; date: string | null; itemId: string | null }>({ open: false, date: null, itemId: null });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: currentMonthExpense, isLoading, error } = useQuery({
    queryKey: ["/api/expenses/month", selectedMonth],
    queryFn: () => api.get<DailyExpense>(`/expenses/month/${selectedMonth}`),
    retry: false,
  });

  const monthNotFound = error instanceof ApiError && error.status === 404;

  const { data: allMonths } = useQuery({
    queryKey: ["/api/expenses/months"],
    queryFn: () => api.get<DailyExpense[]>("/expenses/months"),
  });

  const { ofType, resolve } = useExpenseCategories();
  const memory = useMemo(() => buildCategoryMemory(cleanMonths(allMonths)), [allMonths]);
  // Picker order: most used first (ties keep alphabetical order)
  const pickerCategories = useMemo(() => {
    const byUsage = (type: CategoryType) =>
      [...ofType(type)].sort((a, b) => (memory.usage.get(b.id) ?? 0) - (memory.usage.get(a.id) ?? 0));
    return { expense: byUsage("expense"), earning: byUsage("earning") };
  }, [ofType, memory]);
  const [newCategoryFor, setNewCategoryFor] = useState<{ index: number; type: CategoryType } | null>(null);

  const todayStr = format(new Date(), "yyyy-MM-dd");
  const [expandedDays, setExpandedDays] = useState<Set<string>>(() => new Set([todayStr]));
  const autoScrolledFor = useRef<string | null>(null);

  const form = useForm<ExpenseDayFormData>({
    resolver: zodResolver(expenseDayFormSchema),
    defaultValues: {
      date: new Date(),
      items: [{ purpose: "", amount: 0, type: "expense", categoryId: undefined }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  // Month-level data also feeds the dashboard (months list), keep both fresh
  const invalidateMonth = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/expenses/month", selectedMonth] });
    queryClient.invalidateQueries({ queryKey: ["/api/expenses/months"] });
    queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
  };

  const createMonthMutation = useMutation({
    mutationFn: (month: string) =>
      api.post<DailyExpense>("/expenses/month", { month }),
    onSuccess: () => {
      invalidateMonth();
    },
  });

  const updateSalaryMutation = useMutation({
    mutationFn: ({ month, salaryCredited }: { month: string; salaryCredited: number }) =>
      api.put<DailyExpense>(`/expenses/month/${month}/salary`, { salaryCredited }),
    onSuccess: () => {
      invalidateMonth();
      toast({ title: "Salary updated", description: "Salary has been updated for this month." });
      setIsSalaryDialogOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update salary",
        variant: "destructive",
      });
    },
  });

  const updateBalanceDistributionMutation = useMutation({
    mutationFn: ({ month, balanceSBI, balanceKGB, balanceCash }: { month: string; balanceSBI: number; balanceKGB: number; balanceCash: number }) =>
      api.put<DailyExpense>(`/expenses/month/${month}/balance-distribution`, { balanceSBI, balanceKGB, balanceCash }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expenses/month", selectedMonth] });
      queryClient.invalidateQueries({ queryKey: ["/api/expenses/months"] });
      toast({ title: "Balance distribution updated", description: "Balance has been distributed across sources." });
      setIsBalanceDistributionDialogOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update balance distribution",
        variant: "destructive",
      });
    },
  });

  const addDayMutation = useMutation({
    mutationFn: async (data: ExpenseDayFormData) => {
      try {
        return await api.post<DailyExpense>(`/expenses/month/${selectedMonth}/day`, {
          date: format(data.date, "yyyy-MM-dd"),
          items: data.items,
        });
      } catch (error: any) {
        if (error instanceof ApiError && error.status === 404) {
          await createMonthMutation.mutateAsync(selectedMonth);
          return await api.post<DailyExpense>(`/expenses/month/${selectedMonth}/day`, {
            date: format(data.date, "yyyy-MM-dd"),
            items: data.items,
          });
        }
        throw error;
      }
    },
    onSuccess: () => {
      invalidateMonth();
      toast({ title: "Entry added", description: "Your entry has been recorded." });
      handleCloseDayDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to add entry",
        variant: "destructive",
      });
    },
  });

  const updateDayMutation = useMutation({
    mutationFn: ({ date, items }: { date: string; items: ExpenseItem[] }) =>
      api.put<DailyExpense>(`/expenses/month/${selectedMonth}/day/${date}`, {
        date,
        items,
      }),
    onSuccess: () => {
      invalidateMonth();
      toast({ title: "Entry updated", description: "Your entry has been updated." });
      handleCloseDayDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update entry",
        variant: "destructive",
      });
    },
  });

  const deleteDayMutation = useMutation({
    mutationFn: (date: string) =>
      api.delete<DailyExpense>(`/expenses/month/${selectedMonth}/day/${date}`),
    onSuccess: () => {
      invalidateMonth();
      toast({ title: "Day deleted", description: "The day's entries have been removed." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete day",
        variant: "destructive",
      });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: ({ date, itemId }: { date: string; itemId: string }) =>
      api.delete<DailyExpense>(`/expenses/month/${selectedMonth}/day/${date}/item/${itemId}`),
    onSuccess: () => {
      invalidateMonth();
      toast({ title: "Item deleted", description: "The item has been removed." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete item",
        variant: "destructive",
      });
    },
  });

  const monthDate = parse(selectedMonth, "yyyy-MM", new Date());
  const monthStart = startOfMonth(monthDate);
  const monthEnd = endOfMonth(monthDate);

  const handleCloseDayDialog = () => {
    setIsDayDialogOpen(false);
    form.reset({
      date: new Date(),
      items: [{ purpose: "", amount: 0, type: "expense", categoryId: undefined }],
    });
  };

  /** New entry: pre-pick a date inside the month being viewed (today if it's this month). */
  const openAddDialog = () => {
    const today = new Date();
    form.setValue("date", isSameMonth(today, monthDate) ? today : monthStart);
    setIsDayDialogOpen(true);
  };

  const handleEditDay = (date: string, items: ExpenseItem[]) => {
    form.reset({
      date: parse(date, "yyyy-MM-dd", new Date()),
      items: items.map((item) => ({
        purpose: item.purpose,
        amount: item.amount,
        type: (item.type as "expense" | "earning") ?? "expense",
        categoryId: item.categoryId,
      })),
    });
    setIsDayDialogOpen(true);
  };

  const handleSubmitDay = (data: ExpenseDayFormData) => {
    const dateStr = format(data.date, "yyyy-MM-dd");
    const existingDay = currentMonthExpense?.days.find((d) => d.date === dateStr);

    if (existingDay) {
      updateDayMutation.mutate({ date: dateStr, items: data.items as ExpenseItem[] });
    } else {
      addDayMutation.mutate(data);
    }
  };

  const handleMonthChange = (direction: "prev" | "next") => {
    const current = parse(selectedMonth, "yyyy-MM", new Date());
    const newMonth =
      direction === "prev"
        ? format(new Date(current.getFullYear(), current.getMonth() - 1, 1), "yyyy-MM")
        : format(new Date(current.getFullYear(), current.getMonth() + 1, 1), "yyyy-MM");
    setSelectedMonth(newMonth);
  };

  const formatMonthName = (month: string) =>
    format(parse(month, "yyyy-MM", new Date()), "MMMM yyyy");

  const monthlyTotal = currentMonthExpense?.monthlyTotal || 0;
  const monthlyEarnings = currentMonthExpense?.monthlyEarnings || 0;
  const salaryCredited = currentMonthExpense?.salaryCredited || 0;
  const balance = currentMonthExpense?.balance || 0;
  const balanceSBI = currentMonthExpense?.balanceSBI || 0;
  const balanceKGB = currentMonthExpense?.balanceKGB || 0;
  const balanceCash = currentMonthExpense?.balanceCash || 0;

  const totalIncome = salaryCredited + monthlyEarnings;
  const spentPct = totalIncome > 0 ? Math.min(100, Math.round((monthlyTotal / totalIncome) * 100)) : 0;
  const distributed = balanceSBI + balanceKGB + balanceCash;
  const isCurrentMonth = selectedMonth === format(new Date(), "yyyy-MM");

  // Live totals from the form for the dialog summary
  const formItems = form.watch("items");
  const formExpenseTotal = formItems.reduce(
    (sum, item) => (item.type === "expense" ? sum + (Number(item.amount) || 0) : sum),
    0
  );
  const formEarningsTotal = formItems.reduce(
    (sum, item) => (item.type === "earning" ? sum + (Number(item.amount) || 0) : sum),
    0
  );

  // Opening the page (or coming back to this month) brings today's section into view
  useEffect(() => {
    if (!isCurrentMonth) {
      autoScrolledFor.current = null;
      return;
    }
    if (isLoading || autoScrolledFor.current === selectedMonth) return;
    const raf = requestAnimationFrame(() => {
      const el = document.getElementById(`day-${todayStr}`);
      if (!el) return;
      autoScrolledFor.current = selectedMonth;
      const rect = el.getBoundingClientRect();
      if (rect.top >= 0 && rect.bottom <= window.innerHeight) return; // already on screen
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => cancelAnimationFrame(raf);
  }, [isCurrentMonth, isLoading, selectedMonth, todayStr, currentMonthExpense]);

  if (isLoading) {
    return <PageLoader />;
  }

  const sortedDays = currentMonthExpense?.days
    ? [...currentMonthExpense.days].sort((a, b) => a.date.localeCompare(b.date))
    : [];

  // Today's slot sits in date order; when nothing is logged yet it's an "add" prompt
  type Row = { kind: "day"; day: (typeof sortedDays)[number] } | { kind: "today" };
  const rows: Row[] = sortedDays.map((day) => ({ kind: "day", day }));
  if (isCurrentMonth && !sortedDays.some((d) => d.date === todayStr)) {
    const at = sortedDays.findIndex((d) => d.date > todayStr);
    rows.splice(at === -1 ? rows.length : at, 0, { kind: "today" });
  }

  const allExpanded = sortedDays.length > 0 && sortedDays.every((d) => expandedDays.has(d.date));
  const toggleDay = (date: string) =>
    setExpandedDays((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  const toggleAll = () => setExpandedDays(allExpanded ? new Set() : new Set(sortedDays.map((d) => d.date)));
  const scrollToToday = () => {
    setExpandedDays((prev) => new Set(prev).add(todayStr));
    document.getElementById(`day-${todayStr}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // Month spend by category, biggest first
  const monthCategories = (() => {
    const totals = new Map<string, number>();
    for (const day of sortedDays) {
      for (const item of day.items) {
        if (item.type === "earning") continue;
        const id = resolve(item.categoryId, "expense").id;
        totals.set(id, (totals.get(id) ?? 0) + item.amount);
      }
    }
    return [...totals.entries()]
      .map(([id, total]) => ({ cat: resolve(id, "expense"), total }))
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);
  })();

  /** Category last used for this label, if it still exists. */
  const suggestCategory = (purpose: string, type: CategoryType) => {
    const id = memory.suggest(purpose, type);
    return id && pickerCategories[type].some((c) => c.id === id) ? id : undefined;
  };

  const setItemType = (index: number, type: CategoryType) => {
    if (form.getValues(`items.${index}.type`) === type) return;
    form.setValue(`items.${index}.type`, type);
    form.setValue(`items.${index}.categoryId`, suggestCategory(form.getValues(`items.${index}.purpose`), type));
  };

  const isSaving = addDayMutation.isPending || updateDayMutation.isPending;
  const selectedDate = form.watch("date");

  const sources = [
    { label: "SBI", value: balanceSBI, icon: Landmark, bar: "bg-primary", chip: "bg-primary/10 text-primary" },
    { label: "KGB", value: balanceKGB, icon: Landmark, bar: "bg-violet", chip: "bg-violet/10 text-violet" },
    { label: "Cash", value: balanceCash, icon: Banknote, bar: "bg-success", chip: "bg-success/10 text-success" },
  ];

  return (
    // extra bottom room so the last day can scroll clear of the floating buttons
    <PageContainer className="pb-28 sm:pb-28">
      <PageHeader
        title="Daily Expenses"
        description="Track your monthly expenses and earnings"
        icon={Wallet}
        iconTone="bg-success/10 text-success"
        data-testid="text-expenses-title"
        actions={
          <>
            <Button variant="soft" asChild data-testid="link-insights">
              <Link href={`/insights?month=${selectedMonth}`}>
                <ChartColumn className="h-4 w-4" />
                Insights
              </Link>
            </Button>
            <Button variant="outline" size="icon" asChild className="h-11 w-11 sm:h-10 sm:w-10">
              <Link href="/expenses/categories" aria-label="Manage categories" title="Manage categories" data-testid="link-categories">
                <Shapes className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" onClick={() => setIsSalaryDialogOpen(true)} data-testid="button-set-salary">
              <IndianRupee className="h-4 w-4" />
              Set Salary
            </Button>
            <Button onClick={openAddDialog} className="hidden md:inline-flex" data-testid="button-add-expense">
              <Plus className="h-4 w-4" />
              Add Entry
            </Button>
          </>
        }
      />

      {/* Month overview */}
      <Card className="overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between gap-2 border-b bg-muted/30 px-2 py-2 sm:px-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleMonthChange("prev")}
            aria-label="Previous month"
            data-testid="button-prev-month"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0 text-center">
            <h2 className="truncate text-lg font-bold tracking-tight sm:text-xl">{formatMonthName(selectedMonth)}</h2>
            {isCurrentMonth ? (
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">This month</p>
            ) : (
              <button
                type="button"
                onClick={() => setSelectedMonth(format(new Date(), "yyyy-MM"))}
                className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground hover:text-primary"
              >
                Jump to today
              </button>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleMonthChange("next")}
            aria-label="Next month"
            data-testid="button-next-month"
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        {currentMonthExpense ? (
          <div className="p-4 sm:p-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Balance</p>
                <p
                  className={cn(
                    "num truncate text-[32px] font-extrabold leading-tight tracking-tight sm:text-4xl",
                    balance >= 0 ? "text-foreground" : "text-warning"
                  )}
                >
                  {formatCurrency(balance)}
                </p>
              </div>
              {totalIncome > 0 && (
                <p className="text-xs text-muted-foreground sm:text-right">
                  <span className="font-semibold text-foreground">{spentPct}%</span> of income spent
                </p>
              )}
            </div>

            {totalIncome > 0 && (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-[width] duration-700 ease-spring",
                    spentPct >= 90 ? "bg-destructive" : spentPct >= 70 ? "bg-warning" : "bg-success"
                  )}
                  style={{ width: `${spentPct}%` }}
                />
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="min-w-0 rounded-2xl border bg-success/5 p-3.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-success/15 text-success">
                    <TrendingUp className="h-4 w-4" />
                  </span>
                  <span className="truncate text-xs font-semibold text-muted-foreground">Total Income</span>
                </div>
                <p className="num mt-2 truncate text-lg font-bold text-success sm:text-xl">{formatCurrency(totalIncome)}</p>
                <p className="num mt-0.5 truncate text-[11px] text-muted-foreground">
                  Salary {formatCurrency(salaryCredited)}
                  {monthlyEarnings > 0 && <> + {formatCurrency(monthlyEarnings)}</>}
                </p>
              </div>
              <div className="min-w-0 rounded-2xl border bg-destructive/5 p-3.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-destructive/15 text-destructive">
                    <TrendingDown className="h-4 w-4" />
                  </span>
                  <span className="truncate text-xs font-semibold text-muted-foreground">Total Expenses</span>
                </div>
                <p className="num mt-2 truncate text-lg font-bold text-destructive sm:text-xl">{formatCurrency(monthlyTotal)}</p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {sortedDays.length} day{sortedDays.length === 1 ? "" : "s"} recorded
                </p>
              </div>
            </div>

            {monthCategories.length > 0 && (
              <Link
                href={`/insights?month=${selectedMonth}`}
                className="mt-3 block rounded-2xl border p-3.5 transition-colors hover:bg-accent/50 active:bg-accent/70"
                data-testid="link-month-categories"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">Where it went</span>
                  <span className="flex items-center gap-0.5 text-xs font-semibold text-primary">
                    Full insights
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="mt-2.5 flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full">
                  {monthCategories.map(({ cat, total }) => (
                    <div
                      key={cat.id}
                      className="h-full first:rounded-l-full last:rounded-r-full"
                      style={{ width: `${(total / monthlyTotal) * 100}%`, backgroundColor: catColor(cat.color) }}
                      title={`${cat.name}: ${formatCurrency(total)}`}
                    />
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 xs:grid-cols-2">
                  {monthCategories.slice(0, 4).map(({ cat, total }) => (
                    <div key={cat.id} className="flex min-w-0 items-center gap-2">
                      <CategoryIcon category={cat} size="xs" />
                      <span className="min-w-0 flex-1 truncate text-xs font-medium">{cat.name}</span>
                      <span className="num shrink-0 text-xs font-semibold">{formatCurrency(total)}</span>
                    </div>
                  ))}
                </div>
              </Link>
            )}
          </div>
        ) : (
          <div className="px-4 py-5 text-center text-sm text-muted-foreground">
            Nothing recorded for this month yet.
          </div>
        )}
      </Card>

      {/* Balance Distribution */}
      {currentMonthExpense && (
        <SectionCard
          title="Balance Distribution"
          description={`Total Balance: ${formatCurrency(balance)}`}
          icon={PieChart}
          iconTone="bg-info/10 text-info"
          action={
            <Button
              variant="soft"
              size="sm"
              onClick={() => {
                setDistPreview(null);
                setIsBalanceDistributionDialogOpen(true);
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span className="hidden xs:inline">Distribute</span>
              <span className="xs:hidden">Edit</span>
            </Button>
          }
        >
          {distributed > 0 && (
            <div className="mb-4 flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
              {sources.map((s) =>
                s.value > 0 ? (
                  <div
                    key={s.label}
                    className={cn("h-full first:rounded-l-full last:rounded-r-full", s.bar)}
                    style={{ width: `${(s.value / distributed) * 100}%` }}
                  />
                ) : null
              )}
            </div>
          )}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            {sources.map(({ label, value, icon: Icon, chip }) => (
              <div key={label} className="min-w-0 rounded-2xl border bg-card p-3 sm:p-4">
                <div className="flex items-center gap-1.5">
                  <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md sm:h-7 sm:w-7 sm:rounded-lg", chip)}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate text-xs font-semibold text-muted-foreground">{label}</span>
                </div>
                <p className="num mt-2 truncate text-sm font-bold xs:text-base sm:text-xl">{formatCurrency(value)}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Daily Entries List */}
      {monthNotFound || !currentMonthExpense || sortedDays.length === 0 ? (
        <Card>
          <EmptyState
            icon={Wallet}
            title={monthNotFound ? "Month not created yet" : "No entries for this month"}
            description={
              monthNotFound
                ? "Create this month by adding your first entry."
                : "Start tracking by adding your first expense or earning."
            }
            actionLabel="Add First Entry"
            onAction={openAddDialog}
          />
        </Card>
      ) : (
        <section className="space-y-2.5">
          <div className="flex min-w-0 items-end justify-between gap-2 px-1">
            <div className="min-w-0">
              <h2 className="truncate text-[15px] font-bold sm:text-base">Daily entries</h2>
              <p className="num truncate text-xs text-muted-foreground">
                Expenses {formatCurrency(monthlyTotal)} · Earnings {formatCurrency(monthlyEarnings)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {isCurrentMonth && (
                <Button variant="soft" size="xs" onClick={scrollToToday} data-testid="button-scroll-today">
                  <CalendarCheck className="h-3.5 w-3.5" />
                  Today
                </Button>
              )}
              <Button
                variant="outline"
                size="xs"
                onClick={toggleAll}
                aria-label={allExpanded ? "Collapse all days" : "Expand all days"}
                data-testid="button-toggle-all-days"
              >
                {allExpanded ? <ChevronsDownUp className="h-3.5 w-3.5" /> : <ChevronsUpDown className="h-3.5 w-3.5" />}
                {allExpanded ? "Collapse" : "Expand"}
              </Button>
            </div>
          </div>

          {rows.map((row) => {
            const anchorClass = "scroll-mt-[calc(4.75rem+env(safe-area-inset-top))] md:scroll-mt-24";

            if (row.kind === "today") {
              const t = new Date();
              return (
                <button
                  key="today-slot"
                  id={`day-${todayStr}`}
                  type="button"
                  onClick={openAddDialog}
                  className={cn(
                    anchorClass,
                    "flex w-full min-w-0 items-center gap-3 rounded-2xl border-2 border-dashed border-primary/35 bg-primary/5 p-3.5 text-left transition-colors active:bg-primary/10"
                  )}
                  data-testid="today-empty-slot"
                >
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-primary leading-none text-primary-foreground">
                    <span className="text-base font-extrabold">{format(t, "d")}</span>
                    <span className="mt-0.5 text-[9px] font-bold uppercase">{format(t, "EEE")}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">Today</p>
                    <p className="truncate text-xs text-muted-foreground">Nothing logged yet. Tap to add an entry.</p>
                  </div>
                  <Plus className="h-5 w-5 shrink-0 text-primary" />
                </button>
              );
            }

            const { day } = row;
            const dayEarningsTotal = day.dayEarnings ?? 0;
            const d = parse(day.date, "yyyy-MM-dd", new Date());
            const isToday = day.date === todayStr;
            const expanded = expandedDays.has(day.date);
            const dayCats = Array.from(
              new Map(
                day.items.map((item) => {
                  const cat = resolve(item.categoryId, (item.type ?? "expense") as CategoryType);
                  return [cat.id, cat] as const;
                })
              ).values()
            );

            return (
              <Card
                key={day.date}
                id={`day-${day.date}`}
                className={cn(anchorClass, "overflow-hidden", isToday && "border-primary/40 ring-2 ring-primary/15")}
                data-testid={`expense-day-${day.date}`}
              >
                {/* Day Header — tap to expand / collapse */}
                <div className="flex min-w-0 items-center gap-1 p-1.5 pr-2 sm:p-2 sm:pr-2.5">
                  <button
                    type="button"
                    onClick={() => toggleDay(day.date)}
                    aria-expanded={expanded}
                    aria-controls={`day-items-${day.date}`}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 text-left transition-colors active:bg-accent/70 sm:p-2"
                    data-testid={`button-toggle-day-${day.date}`}
                  >
                    <div
                      className={cn(
                        "flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl leading-none",
                        isToday ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
                      )}
                    >
                      <span className="text-base font-extrabold">{format(d, "d")}</span>
                      <span className="mt-0.5 text-[9px] font-bold uppercase">{format(d, "EEE")}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold sm:text-[15px]">
                        {isToday ? "Today" : format(d, "EEEE")}
                        <span className="font-medium text-muted-foreground">, {format(d, "MMM d")}</span>
                      </p>
                      <div className="mt-0.5 flex min-w-0 items-center gap-x-2.5">
                        {day.dayTotal > 0 && (
                          <span className="num shrink-0 text-[13px] font-bold text-destructive">-{formatCurrency(day.dayTotal)}</span>
                        )}
                        {dayEarningsTotal > 0 && (
                          <span className="num shrink-0 text-[13px] font-bold text-success">+{formatCurrency(dayEarningsTotal)}</span>
                        )}
                        <span className="flex min-w-0 items-center -space-x-1.5">
                          {dayCats.slice(0, 4).map((cat) => (
                            <CategoryIcon key={cat.id} category={cat} size="xs" className="rounded-full bg-card ring-2 ring-card" />
                          ))}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {day.items.length} item{day.items.length === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>
                    <ChevronDown
                      className={cn(
                        "h-[18px] w-[18px] shrink-0 text-muted-foreground transition-transform duration-300 ease-spring",
                        expanded && "rotate-180"
                      )}
                    />
                  </button>
                  <div className="flex shrink-0 items-center">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleEditDay(day.date, day.items)}
                      aria-label="Edit or add items"
                      data-testid={`button-edit-day-${day.date}`}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDeleteDayConfirm({ open: true, date: day.date })}
                      aria-label="Delete day"
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      data-testid={`button-delete-day-${day.date}`}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>

                {/* Items (animated height via grid rows) */}
                <div
                  id={`day-items-${day.date}`}
                  className={cn(
                    "grid transition-[grid-template-rows] duration-300 ease-spring",
                    expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  )}
                  inert={!expanded}
                >
                  <ul className="divide-y overflow-hidden border-t">
                    {day.items.map((item, idx) => {
                      const itemId = (item as any)._id?.toString() || idx.toString();
                      const isEarning = item.type === "earning";
                      const cat = resolve(item.categoryId, isEarning ? "earning" : "expense");
                      return (
                        <li key={itemId} className="flex min-w-0 items-center gap-3 py-2.5 pl-3.5 pr-2 sm:pl-4">
                          <CategoryIcon category={cat} size="md" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{item.purpose}</p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {cat.name}
                              {isEarning && " · Income"}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "num shrink-0 text-sm font-semibold",
                              isEarning ? "text-success" : "text-foreground"
                            )}
                          >
                            {isEarning ? "+" : ""}
                            {formatCurrency(item.amount)}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setDeleteItemConfirm({ open: true, date: day.date, itemId })}
                            aria-label={`Delete ${item.purpose}`}
                            data-testid={`button-delete-item-${day.date}-${idx}`}
                          >
                            <Trash2 />
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </Card>
            );
          })}
        </section>
      )}

      {/* Floating Action Button — always reachable regardless of scroll position */}
      <Fab onClick={openAddDialog} label="Add new expense entry" always data-testid="fab-add-expense" />
      <ScrollToTopButton />

      {/* Set Salary Dialog */}
      <Dialog open={isSalaryDialogOpen} onOpenChange={setIsSalaryDialogOpen}>
        <DialogContent key={selectedMonth} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Set Monthly Salary</DialogTitle>
            <DialogDescription>
              Enter your salary for {formatMonthName(selectedMonth)}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              const salary = parseFloat(formData.get("salary") as string);
              if (!isNaN(salary) && salary >= 0) {
                updateSalaryMutation.mutate({ month: selectedMonth, salaryCredited: salary });
              }
            }}
            className="space-y-4"
          >
            <FormField label="Salary Amount" htmlFor="salary">
              <MoneyInput
                id="salary"
                name="salary"
                placeholder="Enter salary amount"
                defaultValue={salaryCredited || 0}
                data-testid="input-salary"
                autoFocus
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsSalaryDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateSalaryMutation.isPending} data-testid="button-submit-salary">
                {updateSalaryMutation.isPending ? <LoadingSpinner size="sm" /> : "Update Salary"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Balance Distribution Dialog */}
      <Dialog open={isBalanceDistributionDialogOpen} onOpenChange={setIsBalanceDistributionDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Distribute Balance</DialogTitle>
            <DialogDescription>
              Divide the balance ({formatCurrency(balance)}) across SBI, KGB, and Cash. The sum must equal the total balance.
            </DialogDescription>
          </DialogHeader>
          <form
            onChange={(e) => {
              const fd = new FormData(e.currentTarget);
              const sum =
                (parseFloat(fd.get("sbi") as string) || 0) +
                (parseFloat(fd.get("kgb") as string) || 0) +
                (parseFloat(fd.get("cash") as string) || 0);
              setDistPreview(sum);
            }}
            onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              const sbi = parseFloat(formData.get("sbi") as string) || 0;
              const kgb = parseFloat(formData.get("kgb") as string) || 0;
              const cash = parseFloat(formData.get("cash") as string) || 0;
              const total = sbi + kgb + cash;

              if (Math.abs(total - balance) > 0.01) {
                toast({
                  title: "Invalid distribution",
                  description: `Sum (${formatCurrency(total)}) must equal balance (${formatCurrency(balance)})`,
                  variant: "destructive",
                });
                return;
              }

              updateBalanceDistributionMutation.mutate({
                month: selectedMonth,
                balanceSBI: sbi,
                balanceKGB: kgb,
                balanceCash: cash,
              });
            }}
            className="space-y-4"
          >
            <FormField label="SBI Amount" htmlFor="sbi">
              <MoneyInput id="sbi" name="sbi" placeholder="Enter SBI amount" defaultValue={balanceSBI} min="0" />
            </FormField>
            <FormField label="KGB Amount" htmlFor="kgb">
              <MoneyInput id="kgb" name="kgb" placeholder="Enter KGB amount" defaultValue={balanceKGB} min="0" />
            </FormField>
            <FormField label="Cash Amount" htmlFor="cash">
              <MoneyInput id="cash" name="cash" placeholder="Enter Cash amount" defaultValue={balanceCash} min="0" />
            </FormField>

            {(() => {
              const allocated = distPreview ?? distributed;
              const remaining = balance - allocated;
              const ok = Math.abs(remaining) <= 0.01;
              return (
                <div
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm",
                    ok ? "border-success/30 bg-success/5" : "border-warning/30 bg-warning/5"
                  )}
                >
                  <span className="text-muted-foreground">
                    Allocated <span className="num font-semibold text-foreground">{formatCurrency(allocated)}</span>
                  </span>
                  <span className={cn("num font-semibold", ok ? "text-success" : "text-warning")}>
                    {ok ? "Balanced" : `${remaining > 0 ? "Left" : "Over"} ${formatCurrency(Math.abs(remaining))}`}
                  </span>
                </div>
              );
            })()}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsBalanceDistributionDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateBalanceDistributionMutation.isPending}>
                {updateBalanceDistributionMutation.isPending ? <LoadingSpinner size="sm" /> : "Update Distribution"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Expense / Earning Dialog */}
      <Dialog open={isDayDialogOpen} onOpenChange={(open) => !open && handleCloseDayDialog()}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Daily Entry</DialogTitle>
            <DialogDescription>
              Add expenses or earnings for a specific day in {formatMonthName(selectedMonth)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(handleSubmitDay)} className="space-y-5">
            {/* Date Picker */}
            <FormField label="Date">
              <Popover open={isDatePickerOpen} onOpenChange={setIsDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(
                      "w-full justify-start rounded-xl px-3.5 text-left font-medium",
                      !selectedDate && "text-muted-foreground"
                    )}
                    data-testid="button-select-date"
                  >
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    {selectedDate ? format(selectedDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={selectedDate}
                    defaultMonth={selectedDate ?? monthStart}
                    startMonth={monthStart}
                    endMonth={monthStart}
                    onSelect={(date) => {
                      if (date) {
                        form.setValue("date", date);
                        setIsDatePickerOpen(false);
                      }
                    }}
                    autoFocus
                    disabled={(date) => date < monthStart || date > monthEnd}
                  />
                </PopoverContent>
              </Popover>
            </FormField>

            {/* Items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-foreground/85">Items</span>
                <span className="text-xs text-muted-foreground">{fields.length} item{fields.length === 1 ? "" : "s"}</span>
              </div>

              {fields.map((field, index) => {
                const itemType = form.watch(`items.${index}.type`);
                const itemCategoryId = form.watch(`items.${index}.categoryId`);
                const isEarning = itemType === "earning";

                return (
                  <div
                    key={field.id}
                    className={cn(
                      "min-w-0 space-y-3 rounded-2xl border p-3 transition-colors sm:p-3.5",
                      isEarning ? "border-success/30 bg-success/5" : "border-destructive/25 bg-destructive/5"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      {/* Type Toggle */}
                      <div className="flex h-9 flex-1 items-center gap-1 rounded-xl bg-card p-1 shadow-xs xs:flex-none">
                        <button
                          type="button"
                          onClick={() => setItemType(index, "expense")}
                          className={cn(
                            "flex h-full flex-1 items-center justify-center gap-1 rounded-lg px-3 text-xs font-semibold transition-all",
                            !isEarning ? "bg-destructive text-destructive-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                          )}
                          title="Mark as Expense"
                          aria-pressed={!isEarning}
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          Expense
                        </button>
                        <button
                          type="button"
                          onClick={() => setItemType(index, "earning")}
                          className={cn(
                            "flex h-full flex-1 items-center justify-center gap-1 rounded-lg px-3 text-xs font-semibold transition-all",
                            isEarning ? "bg-success text-success-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                          )}
                          title="Mark as Earning"
                          aria-pressed={isEarning}
                        >
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                          Earning
                        </button>
                      </div>
                      <span className="hidden flex-1 xs:block" />
                      {fields.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => remove(index)}
                          aria-label="Remove item"
                          data-testid={`button-remove-${index}`}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>

                    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_7.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-3">
                      <div className="min-w-0 space-y-1">
                        <Input
                          placeholder={isEarning ? "Source (e.g., Freelance)" : "Purpose (e.g., Food)"}
                          aria-invalid={!!form.formState.errors.items?.[index]?.purpose}
                          {...form.register(`items.${index}.purpose`, {
                            // Auto-file a familiar label under the category it was used with before
                            onBlur: (e) => {
                              if (form.getValues(`items.${index}.categoryId`)) return;
                              const suggested = suggestCategory(e.target.value, itemType);
                              if (suggested) form.setValue(`items.${index}.categoryId`, suggested);
                            },
                          })}
                          data-testid={`input-purpose-${index}`}
                        />
                        {form.formState.errors.items?.[index]?.purpose && (
                          <p className="text-xs font-medium text-destructive">
                            {form.formState.errors.items[index]?.purpose?.message}
                          </p>
                        )}
                      </div>
                      <MoneyInput
                        placeholder="0"
                        {...form.register(`items.${index}.amount`, { valueAsNumber: true })}
                        data-testid={`input-amount-${index}`}
                      />
                    </div>

                    <CategoryPicker
                      categories={pickerCategories[itemType]}
                      value={itemCategoryId}
                      onChange={(id) => form.setValue(`items.${index}.categoryId`, id)}
                      onCreate={() => setNewCategoryFor({ index, type: itemType })}
                    />
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => append({ purpose: "", amount: 0, type: "expense", categoryId: undefined })}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary active:scale-[0.99]"
                data-testid="button-add-item"
              >
                <Plus className="h-4 w-4" />
                Add Item
              </button>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 rounded-2xl bg-destructive/10 p-3">
                <span className="flex items-center gap-1 text-xs font-semibold text-destructive">
                  <TrendingDown className="h-3.5 w-3.5" />
                  Expenses
                </span>
                <span className="num mt-1 block truncate text-base font-bold text-destructive">
                  {formatCurrency(formExpenseTotal)}
                </span>
              </div>
              <div className="min-w-0 rounded-2xl bg-success/10 p-3">
                <span className="flex items-center gap-1 text-xs font-semibold text-success">
                  <TrendingUp className="h-3.5 w-3.5" />
                  Earnings
                </span>
                <span className="num mt-1 block truncate text-base font-bold text-success">
                  {formatCurrency(formEarningsTotal)}
                </span>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDayDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving} data-testid="button-submit-expense">
                {isSaving ? <LoadingSpinner size="sm" /> : "Save Entry"}
              </Button>
            </DialogFooter>
          </form>

          {/* Quick-create a category without leaving the entry */}
          <CategoryFormDialog
            open={!!newCategoryFor}
            onOpenChange={(open) => !open && setNewCategoryFor(null)}
            defaultType={newCategoryFor?.type}
            onSaved={(c) => {
              if (newCategoryFor && c.type === newCategoryFor.type) {
                form.setValue(`items.${newCategoryFor.index}.categoryId`, c.id);
              }
            }}
          />
        </DialogContent>
      </Dialog>

      <ConfirmationModal
        open={deleteDayConfirm.open}
        onOpenChange={(open) => setDeleteDayConfirm({ open, date: open ? deleteDayConfirm.date : null })}
        onConfirm={() => deleteDayConfirm.date && deleteDayMutation.mutate(deleteDayConfirm.date)}
        variant="delete"
        title="Delete Day Entries"
        description="Are you sure you want to delete all entries for this day? This action cannot be undone."
        isLoading={deleteDayMutation.isPending}
      />

      <ConfirmationModal
        open={deleteItemConfirm.open}
        onOpenChange={(open) =>
          setDeleteItemConfirm({ open, date: open ? deleteItemConfirm.date : null, itemId: open ? deleteItemConfirm.itemId : null })
        }
        onConfirm={() =>
          deleteItemConfirm.date && deleteItemConfirm.itemId &&
          deleteItemMutation.mutate({ date: deleteItemConfirm.date, itemId: deleteItemConfirm.itemId })
        }
        variant="delete"
        title="Delete Item"
        description="Are you sure you want to delete this item? This action cannot be undone."
        isLoading={deleteItemMutation.isPending}
      />
    </PageContainer>
  );
}
