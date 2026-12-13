import type { CategoryType } from "./schema";

/** Starter set given to every user the first time categories are loaded. */
export const DEFAULT_CATEGORIES: { name: string; type: CategoryType; icon: string; color: string }[] = [
  { name: "Food & Dining", type: "expense", icon: "utensils", color: "orange" },
  { name: "Groceries", type: "expense", icon: "shopping-cart", color: "green" },
  { name: "Transport", type: "expense", icon: "bus", color: "blue" },
  { name: "Fuel", type: "expense", icon: "fuel", color: "red" },
  { name: "Bills & Utilities", type: "expense", icon: "zap", color: "yellow" },
  { name: "Rent & Home", type: "expense", icon: "house", color: "violet" },
  { name: "Shopping", type: "expense", icon: "shopping-bag", color: "magenta" },
  { name: "Health", type: "expense", icon: "heart-pulse", color: "aqua" },
  { name: "Entertainment", type: "expense", icon: "film", color: "sky" },
  { name: "Education", type: "expense", icon: "graduation-cap", color: "brown" },
  { name: "Family", type: "expense", icon: "users", color: "lime" },
  { name: "Other", type: "expense", icon: "tag", color: "slate" },
  { name: "Freelance", type: "earning", icon: "laptop", color: "blue" },
  { name: "Business", type: "earning", icon: "briefcase", color: "violet" },
  { name: "Bonus", type: "earning", icon: "award", color: "yellow" },
  { name: "Interest", type: "earning", icon: "piggy-bank", color: "aqua" },
  { name: "Refund", type: "earning", icon: "rotate-ccw", color: "orange" },
  { name: "Gift", type: "earning", icon: "gift", color: "magenta" },
  { name: "Other Income", type: "earning", icon: "hand-coins", color: "slate" },
];
