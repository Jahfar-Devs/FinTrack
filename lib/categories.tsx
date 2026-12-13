"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Award, Baby, Banknote, Beer, BookOpen, Briefcase, Building2, Bus, Camera, Car, CircleDashed, Coffee,
  CreditCard, Dumbbell, Film, Fuel, Gamepad2, Gem, Gift, GraduationCap, HandCoins, HandHeart, Headphones,
  HeartPulse, House, Landmark, Laptop, Lightbulb, MoonStar, Music, Package, PawPrint, PiggyBank, Pill,
  Plane, Receipt, RotateCcw, Scissors, Shirt, ShoppingBag, ShoppingCart, Smartphone, Sofa, Sparkles,
  Sprout, Store, Tag, Ticket, Train, TrendingUp, Tv, Users, Utensils, Wallet, Wifi, Wrench, Zap,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { CategoryType, DailyExpense, ExpenseCategory } from "@shared/schema";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  coffee: Coffee,
  beer: Beer,
  "shopping-cart": ShoppingCart,
  "shopping-bag": ShoppingBag,
  store: Store,
  shirt: Shirt,
  gem: Gem,
  bus: Bus,
  car: Car,
  train: Train,
  plane: Plane,
  fuel: Fuel,
  zap: Zap,
  wifi: Wifi,
  smartphone: Smartphone,
  receipt: Receipt,
  house: House,
  sofa: Sofa,
  lightbulb: Lightbulb,
  wrench: Wrench,
  "heart-pulse": HeartPulse,
  pill: Pill,
  dumbbell: Dumbbell,
  scissors: Scissors,
  sparkles: Sparkles,
  film: Film,
  tv: Tv,
  music: Music,
  headphones: Headphones,
  "gamepad-2": Gamepad2,
  ticket: Ticket,
  camera: Camera,
  "graduation-cap": GraduationCap,
  "book-open": BookOpen,
  users: Users,
  baby: Baby,
  "paw-print": PawPrint,
  "hand-heart": HandHeart,
  "moon-star": MoonStar,
  gift: Gift,
  package: Package,
  sprout: Sprout,
  "credit-card": CreditCard,
  landmark: Landmark,
  "building-2": Building2,
  laptop: Laptop,
  briefcase: Briefcase,
  award: Award,
  "piggy-bank": PiggyBank,
  "trending-up": TrendingUp,
  "rotate-ccw": RotateCcw,
  "hand-coins": HandCoins,
  banknote: Banknote,
  wallet: Wallet,
  tag: Tag,
};

export const CATEGORY_ICON_KEYS = Object.keys(CATEGORY_ICONS);

export const CATEGORY_COLORS = [
  "blue", "orange", "aqua", "yellow", "magenta", "green",
  "violet", "red", "sky", "brown", "slate", "lime",
] as const;

/** CSS colour for a palette key (theme-aware via --cat-* variables). */
export function catColor(key?: string) {
  const k = CATEGORY_COLORS.includes(key as any) ? key : "slate";
  return `var(--cat-${k})`;
}

/** Translucent tint of a palette colour, for chip backgrounds. */
export function catTint(key?: string, pct = 14) {
  return `color-mix(in srgb, ${catColor(key)} ${pct}%, transparent)`;
}

/** Shape the UI needs; real categories plus the virtual buckets below. */
export interface CategoryView {
  id: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
}

export const UNCATEGORIZED_ID = "__none";
export const SALARY_ID = "__salary";

export function uncategorized(type: CategoryType): CategoryView {
  return { id: UNCATEGORIZED_ID, name: "Uncategorized", type, icon: "__none", color: "slate" };
}

export const SALARY_CATEGORY: CategoryView = {
  id: SALARY_ID,
  name: "Monthly Salary",
  type: "earning",
  icon: "banknote",
  color: "green",
};

const sizes = {
  xs: "h-6 w-6 rounded-md [&_svg]:h-3.5 [&_svg]:w-3.5",
  sm: "h-7 w-7 rounded-lg [&_svg]:h-3.5 [&_svg]:w-3.5",
  md: "h-9 w-9 rounded-xl [&_svg]:h-[18px] [&_svg]:w-[18px]",
  lg: "h-12 w-12 rounded-2xl [&_svg]:h-6 [&_svg]:w-6",
};

/** Coloured icon chip for a category. */
export function CategoryIcon({
  category,
  size = "md",
  className,
}: {
  category: Pick<CategoryView, "icon" | "color">;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const Icon = category.icon === "__none" ? CircleDashed : CATEGORY_ICONS[category.icon] ?? Tag;
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center", sizes[size], className)}
      style={{ backgroundColor: catTint(category.color), color: catColor(category.color) }}
    >
      <Icon />
    </span>
  );
}

export const CATEGORIES_QUERY_KEY = ["/api/expense-categories"];

export function useExpenseCategories() {
  const query = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: () => api.get<ExpenseCategory[]>("/expense-categories"),
    staleTime: 5 * 60 * 1000,
  });

  const helpers = useMemo(() => {
    const list = [...(query.data ?? [])].sort((a, b) => a.name.localeCompare(b.name));
    const byId = new Map<string, CategoryView>(list.map((c) => [c.id, c]));
    /** Resolve an item's category; unknown/deleted ids fall back to Uncategorized. */
    const resolve = (id: string | undefined, type: CategoryType): CategoryView => {
      if (id === SALARY_ID) return SALARY_CATEGORY;
      const c = id ? byId.get(id) : undefined;
      return c && c.type === type ? c : uncategorized(type);
    };
    return {
      categories: list,
      byId,
      resolve,
      ofType: (type: CategoryType) => list.filter((c) => c.type === type),
    };
  }, [query.data]);

  return { ...query, ...helpers };
}

const normalizePurpose = (p: string) => p.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Learned from history: how often each category is used (for ordering the
 * picker) and which category a label was last filed under (for auto-fill).
 */
export function buildCategoryMemory(months: DailyExpense[] | undefined) {
  const usage = new Map<string, number>();
  const byPurpose = new Map<string, string>();
  const sorted = [...(months ?? [])].sort((a, b) => a.month.localeCompare(b.month));
  for (const m of sorted) {
    const days = [...m.days].sort((a, b) => a.date.localeCompare(b.date));
    for (const d of days) {
      for (const item of d.items) {
        if (!item.categoryId) continue;
        usage.set(item.categoryId, (usage.get(item.categoryId) ?? 0) + 1);
        byPurpose.set(`${item.type ?? "expense"}:${normalizePurpose(item.purpose)}`, item.categoryId);
      }
    }
  }
  return {
    usage,
    suggest: (purpose: string, type: CategoryType) => byPurpose.get(`${type}:${normalizePurpose(purpose)}`),
  };
}
