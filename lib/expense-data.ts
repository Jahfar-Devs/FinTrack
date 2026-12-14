import type { DailyExpense } from "@shared/schema";

const MONTH = /^\d{4}-\d{2}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Month documents as the analytics code expects them. Older records can lack
 * `month`, a day's `date`, or the `days` / `items` arrays; those are dropped
 * or defaulted here so one bad record can't crash a whole page.
 */
export function cleanMonths(months: DailyExpense[] | undefined | null): DailyExpense[] {
  return (months ?? [])
    .filter((m) => typeof m?.month === "string" && MONTH.test(m.month))
    .map((m) => ({
      ...m,
      salaryCredited: Number(m.salaryCredited) || 0,
      days: (m.days ?? [])
        .filter((d) => typeof d?.date === "string" && DATE.test(d.date))
        .map((d) => ({
          ...d,
          items: (d.items ?? []).filter(
            (i) => i && typeof i.purpose === "string" && Number.isFinite(Number(i.amount))
          ),
        })),
    }));
}
