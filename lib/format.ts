const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
});

const compact = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** ₹1,23,456 — same output as the original per-page formatters. */
export function formatCurrency(amount: number) {
  return inr.format(amount || 0);
}

/** 1.2L / 12K style, for chart axes and tight spaces. */
export function formatCompact(amount: number) {
  return compact.format(amount || 0);
}
