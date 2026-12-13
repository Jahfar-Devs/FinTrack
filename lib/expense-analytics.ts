/**
 * Pure aggregation over the month documents the app already loads
 * (/api/expenses/months). No React here, so it's easy to reason about.
 */
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfYear,
  format,
  getDay,
  parse,
  startOfMonth,
  startOfYear,
} from "date-fns";
import type { CategoryType, DailyExpense } from "@shared/schema";
import { SALARY_ID, UNCATEGORIZED_ID } from "@/lib/categories";

export interface FlatItem {
  key: string;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  purpose: string;
  amount: number;
  type: CategoryType;
  categoryId: string; // real id or UNCATEGORIZED_ID
}

export type PeriodKind = "month" | "year" | "all";
export interface Period {
  kind: PeriodKind;
  /** "2026-12" for month, "2026" for year, "all" */
  key: string;
}

const ymd = (d: Date) => format(d, "yyyy-MM-dd");
const ym = (d: Date) => format(d, "yyyy-MM");

/**
 * Every item, newest data shape. `validIds` maps unknown/deleted category ids to
 * Uncategorized, so totals never point at a category that no longer exists.
 */
export function flattenMonths(months: DailyExpense[], validIds: Set<string>): FlatItem[] {
  const out: FlatItem[] = [];
  for (const m of months) {
    for (const d of m.days) {
      d.items.forEach((item, i) => {
        const id = item.categoryId && validIds.has(item.categoryId) ? item.categoryId : UNCATEGORIZED_ID;
        out.push({
          key: `${d.date}-${(item as any)._id ?? i}`,
          date: d.date,
          month: m.month,
          purpose: item.purpose,
          amount: Number(item.amount) || 0,
          type: item.type === "earning" ? "earning" : "expense",
          categoryId: id,
        });
      });
    }
  }
  return out;
}

export function inPeriod(dateOrMonth: string, period: Period) {
  if (period.kind === "all") return true;
  return dateOrMonth.startsWith(period.kind === "month" ? period.key : `${period.key}-`);
}

export function periodStart(period: Period, firstDate?: string): Date | null {
  if (period.kind === "month") return startOfMonth(parse(period.key, "yyyy-MM", new Date()));
  if (period.kind === "year") return startOfYear(parse(period.key, "yyyy", new Date()));
  return firstDate ? parse(firstDate, "yyyy-MM-dd", new Date()) : null;
}

export function periodEnd(period: Period, lastDate?: string): Date | null {
  if (period.kind === "month") return endOfMonth(parse(period.key, "yyyy-MM", new Date()));
  if (period.kind === "year") return endOfYear(parse(period.key, "yyyy", new Date()));
  return lastDate ? parse(lastDate, "yyyy-MM-dd", new Date()) : null;
}

export function shiftPeriod(period: Period, dir: -1 | 1): Period {
  if (period.kind === "month") return { kind: "month", key: ym(addMonths(parse(period.key, "yyyy-MM", new Date()), dir)) };
  if (period.kind === "year") return { kind: "year", key: String(Number(period.key) + dir) };
  return period;
}

export function previousPeriod(period: Period): Period | null {
  return period.kind === "all" ? null : shiftPeriod(period, -1);
}

export function periodLabel(period: Period, short = false) {
  if (period.kind === "month") return format(parse(period.key, "yyyy-MM", new Date()), short ? "MMM yyyy" : "MMMM yyyy");
  if (period.kind === "year") return period.key;
  return "All time";
}

/**
 * Days of the period that have already happened, from the first recorded entry
 * on (days before tracking began would drag every average down).
 */
export function elapsedDays(period: Period, today: Date, firstDate?: string): Date[] {
  let start = periodStart(period, firstDate);
  if (!start) return [];
  const first = firstDate ? parse(firstDate, "yyyy-MM-dd", new Date()) : null;
  if (first && first > start) start = first;
  const rawEnd = periodEnd(period, ymd(today)) ?? today;
  const end = rawEnd > today ? today : rawEnd;
  if (end < start) return [];
  return eachDayOfInterval({ start, end });
}

export interface Summary {
  expense: number;
  earnings: number;
  salary: number;
  income: number;
  net: number;
  savingsRate: number | null; // % of income kept
  entries: number;
  activeDays: number; // days with at least one expense
  daysElapsed: number;
  avgPerDay: number;
  /** Month-end projection at the current pace (current month only). */
  projected: number | null;
}

export function summarize(
  months: DailyExpense[],
  items: FlatItem[],
  period: Period,
  today: Date,
  firstDate?: string
): Summary {
  const scoped = items.filter((i) => inPeriod(i.date, period));
  const expense = sum(scoped.filter((i) => i.type === "expense"));
  const earnings = sum(scoped.filter((i) => i.type === "earning"));
  const salary = months.filter((m) => inPeriod(m.month, period)).reduce((s, m) => s + (m.salaryCredited || 0), 0);
  const income = salary + earnings;
  const days = elapsedDays(period, today, firstDate);
  const daysElapsed = days.length;
  const activeDays = new Set(scoped.filter((i) => i.type === "expense").map((i) => i.date)).size;

  // Spent so far + a typical (median) day for each remaining day. The median
  // keeps one-offs like rent from inflating the forecast.
  let projected: number | null = null;
  if (period.kind === "month" && period.key === ym(today) && daysElapsed > 0) {
    const perDay = new Map<string, number>();
    for (const i of scoped) if (i.type === "expense") perDay.set(i.date, (perDay.get(i.date) ?? 0) + i.amount);
    const daily = days.map((d) => perDay.get(ymd(d)) ?? 0).sort((x, y) => x - y);
    const mid = Math.floor(daily.length / 2);
    const median = daily.length % 2 ? daily[mid] : (daily[mid - 1] + daily[mid]) / 2;
    const remaining = endOfMonth(today).getDate() - daysElapsed;
    projected = Math.round(expense + median * remaining);
  }

  return {
    expense,
    earnings,
    salary,
    income,
    net: income - expense,
    savingsRate: income > 0 ? ((income - expense) / income) * 100 : null,
    entries: scoped.length,
    activeDays,
    daysElapsed,
    avgPerDay: daysElapsed > 0 ? expense / daysElapsed : 0,
    projected,
  };
}

const sum = (list: FlatItem[]) => list.reduce((s, i) => s + i.amount, 0);

export interface CategoryRow {
  id: string;
  total: number;
  count: number;
  share: number; // 0-100
  prevTotal: number;
  largest: number;
}

/** Totals per category for one side (expense or income), biggest first. */
export function categoryBreakdown(
  months: DailyExpense[],
  items: FlatItem[],
  type: CategoryType,
  period: Period
): CategoryRow[] {
  const prev = previousPeriod(period);
  const rows = new Map<string, CategoryRow>();
  const row = (id: string) => {
    let r = rows.get(id);
    if (!r) rows.set(id, (r = { id, total: 0, count: 0, share: 0, prevTotal: 0, largest: 0 }));
    return r;
  };

  for (const i of items) {
    if (i.type !== type) continue;
    if (inPeriod(i.date, period)) {
      const r = row(i.categoryId);
      r.total += i.amount;
      r.count += 1;
      r.largest = Math.max(r.largest, i.amount);
    } else if (prev && inPeriod(i.date, prev)) {
      row(i.categoryId).prevTotal += i.amount;
    }
  }

  // Salary is month-level, not an item: show it as its own income source
  if (type === "earning") {
    for (const m of months) {
      if (!m.salaryCredited) continue;
      if (inPeriod(m.month, period)) {
        const r = row(SALARY_ID);
        r.total += m.salaryCredited;
        r.count += 1;
        r.largest = Math.max(r.largest, m.salaryCredited);
      } else if (prev && inPeriod(m.month, prev)) {
        row(SALARY_ID).prevTotal += m.salaryCredited;
      }
    }
  }

  const list = [...rows.values()].filter((r) => r.total > 0);
  const grand = list.reduce((s, r) => s + r.total, 0);
  list.forEach((r) => (r.share = grand > 0 ? (r.total / grand) * 100 : 0));
  return list.sort((a, b) => b.total - a.total);
}

export interface MonthPoint {
  month: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

/** Month-by-month income vs expense around the selected period. */
export function monthlySeries(months: DailyExpense[], period: Period, today: Date): MonthPoint[] {
  let keys: string[] = [];
  if (period.kind === "month") {
    const end = parse(period.key, "yyyy-MM", new Date());
    keys = Array.from({ length: 6 }, (_, i) => ym(addMonths(end, i - 5)));
  } else if (period.kind === "year") {
    const start = parse(period.key, "yyyy", new Date());
    const lastMonth = period.key === format(today, "yyyy") ? today.getMonth() : 11;
    keys = Array.from({ length: lastMonth + 1 }, (_, i) => ym(addMonths(start, i)));
  } else {
    const recorded = months.map((m) => m.month).sort();
    if (recorded.length) {
      let cur = parse(recorded[0], "yyyy-MM", new Date());
      const end = parse(recorded[recorded.length - 1], "yyyy-MM", new Date());
      while (cur <= end) {
        keys.push(ym(cur));
        cur = addMonths(cur, 1);
      }
      keys = keys.slice(-24);
    }
  }

  const byMonth = new Map(months.map((m) => [m.month, m]));
  const multiYear = new Set(keys.map((k) => k.slice(0, 4))).size > 1;
  return keys.map((k) => {
    const m = byMonth.get(k);
    const income = (m?.salaryCredited ?? 0) + (m?.monthlyEarnings ?? 0);
    const expense = m?.monthlyTotal ?? 0;
    const d = parse(k, "yyyy-MM", new Date());
    return { month: k, label: format(d, multiYear ? "MMM ''yy" : "MMM"), income, expense, net: income - expense };
  });
}

export interface DayTotals {
  expense: number;
  earning: number;
  items: FlatItem[];
}

export function dailyTotals(items: FlatItem[]): Map<string, DayTotals> {
  const map = new Map<string, DayTotals>();
  for (const i of items) {
    let d = map.get(i.date);
    if (!d) map.set(i.date, (d = { expense: 0, earning: 0, items: [] }));
    d[i.type] += i.amount;
    d.items.push(i);
  }
  return map;
}

export interface WeekdayPoint {
  weekday: number; // 0 = Sunday
  label: string;
  total: number;
  avg: number;
}

/** Average spend per weekday over the days that have already passed. */
export function weekdayPattern(byDay: Map<string, DayTotals>, days: Date[]): WeekdayPoint[] {
  const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const totals = Array(7).fill(0);
  const counts = Array(7).fill(0);
  for (const d of days) {
    const w = getDay(d);
    counts[w] += 1;
    totals[w] += byDay.get(ymd(d))?.expense ?? 0;
  }
  return labels.map((label, w) => ({ weekday: w, label, total: totals[w], avg: counts[w] ? totals[w] / counts[w] : 0 }));
}

export interface LabelRow {
  label: string;
  total: number;
  count: number;
  categoryId: string;
}

/** Most-spent labels ("Tea", "Petrol" …), merged case-insensitively. */
export function topLabels(items: FlatItem[], limit = 6): LabelRow[] {
  const map = new Map<string, LabelRow & { cats: Map<string, number> }>();
  for (const i of items) {
    if (i.type !== "expense") continue;
    const k = i.purpose.trim().toLowerCase().replace(/\s+/g, " ");
    if (!k) continue;
    let r = map.get(k);
    if (!r) map.set(k, (r = { label: i.purpose.trim(), total: 0, count: 0, categoryId: i.categoryId, cats: new Map() }));
    r.total += i.amount;
    r.count += 1;
    r.cats.set(i.categoryId, (r.cats.get(i.categoryId) ?? 0) + 1);
  }
  return [...map.values()]
    .map(({ cats, ...r }) => ({ ...r, categoryId: [...cats.entries()].sort((a, b) => b[1] - a[1])[0][0] }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

/** Longest run of consecutive elapsed days with no expense. */
export function longestNoSpendStreak(byDay: Map<string, DayTotals>, days: Date[]) {
  let best = 0;
  let cur = 0;
  for (const d of days) {
    if ((byDay.get(ymd(d))?.expense ?? 0) > 0) cur = 0;
    else best = Math.max(best, ++cur);
  }
  return best;
}

export function pctChange(now: number, before: number): number | null {
  if (before <= 0) return null;
  return ((now - before) / before) * 100;
}

export function firstAndLastDate(items: FlatItem[]) {
  let first: string | undefined;
  let last: string | undefined;
  for (const i of items) {
    if (!first || i.date < first) first = i.date;
    if (!last || i.date > last) last = i.date;
  }
  return { first, last };
}

/**
 * When the period is still running (this month / this year), comparing it with
 * the whole previous period is unfair. This returns the previous period cut to
 * the same point ("Dec 1-13" vs "Nov 1-13"), or null for a full comparison.
 */
export function comparableCutoff(period: Period, today: Date): ((date: string) => boolean) | null {
  if (period.kind === "month" && period.key === format(today, "yyyy-MM")) {
    const day = today.getDate();
    return (date) => Number(date.slice(8, 10)) <= day;
  }
  if (period.kind === "year" && period.key === format(today, "yyyy")) {
    const md = format(today, "MM-dd");
    return (date) => date.slice(5) <= md;
  }
  return null;
}
