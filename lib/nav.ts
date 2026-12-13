import {
  LayoutDashboard,
  Wallet,
  Target,
  CalendarDays,
  CreditCard,
  ArrowLeftRight,
  User,
  BookOpen,
  Heart,
  ClipboardCheck,
  Bell,
  ChartColumn,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  short: string;
  url: string;
  icon: LucideIcon;
  /** Tailwind classes for the coloured icon chip */
  tone: string;
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Money",
    items: [
      { title: "Dashboard", short: "Home", url: "/dashboard", icon: LayoutDashboard, tone: "bg-primary/10 text-primary" },
      { title: "Daily Expenses", short: "Expenses", url: "/expenses", icon: Wallet, tone: "bg-success/10 text-success" },
      { title: "Insights", short: "Insights", url: "/insights", icon: ChartColumn, tone: "bg-primary/10 text-primary" },
      { title: "EMI & Kuri", short: "EMI", url: "/emi", icon: CreditCard, tone: "bg-warning/15 text-warning" },
      { title: "Finance", short: "Finance", url: "/finance", icon: ArrowLeftRight, tone: "bg-info/10 text-info" },
    ],
  },
  {
    label: "Planning",
    items: [
      { title: "Task Sheet", short: "Tasks", url: "/daily-tasks", icon: ClipboardCheck, tone: "bg-violet/10 text-violet" },
      { title: "Goals", short: "Goals", url: "/goals", icon: Target, tone: "bg-destructive/10 text-destructive" },
      { title: "Plans", short: "Plans", url: "/plans", icon: CalendarDays, tone: "bg-info/10 text-info" },
      { title: "Reminders", short: "Reminders", url: "/reminders", icon: Bell, tone: "bg-warning/15 text-warning" },
    ],
  },
  {
    label: "Personal",
    items: [
      { title: "Memories", short: "Memories", url: "/memories", icon: BookOpen, tone: "bg-violet/10 text-violet" },
      { title: "Wishlist", short: "Wishlist", url: "/wishlist", icon: Heart, tone: "bg-destructive/10 text-destructive" },
      { title: "Profile", short: "Profile", url: "/profile", icon: User, tone: "bg-muted text-foreground" },
    ],
  },
];

export const ALL_NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/** Bottom-tab destinations on mobile (the rest live under "More"). */
export const PRIMARY_URLS = ["/dashboard", "/expenses", "/daily-tasks", "/emi"];

export function findNav(pathname: string | null): NavItem | undefined {
  if (!pathname) return undefined;
  return ALL_NAV.find((i) => pathname === i.url || pathname.startsWith(i.url + "/"));
}

export function getInitials(name?: string | null) {
  if (!name) return "U";
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}
