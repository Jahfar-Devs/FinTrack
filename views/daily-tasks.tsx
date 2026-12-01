"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Plus,
  ClipboardCheck,
  Trash2,
  Edit2,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Layers,
  ListTodo,
  CheckCircle2,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/EmptyState";
import { PageLoader, LoadingSpinner } from "@/components/LoadingSpinner";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { PageHeader, PageContainer } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { FormField } from "@/components/FormField";
import { Fab } from "@/components/Fab";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { DailyTask } from "@shared/schema";

const taskFormSchema = z.object({
  taskName: z.string().min(1, "Task name is required"),
  frequency: z.enum(["daily", "weekly", "monthly"]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date is required"),
  group: z.string().trim().max(40, "Group name must be 40 characters or less").optional(),
});

type Frequency = "daily" | "weekly" | "monthly";

/** Block key / filter value for tasks that are not in any group. */
const INDIVIDUAL = "__individual";
const COLLAPSE_KEY = "tasks:collapsed-groups";
const FILTER_KEY = "tasks:group-filter";
const FREQ_ORDER: Record<Frequency, number> = { daily: 0, weekly: 1, monthly: 2 };
const FREQ_LABEL: Record<Frequency, string> = { daily: "Daily", weekly: "Weekly", monthly: "Monthly" };

function groupOf(task: DailyTask): string {
  return task.group?.trim() || "";
}

interface TaskBlock {
  key: string;
  group: string | null;
  tasks: DailyTask[];
}

/** Groups (A–Z, tasks in the order they were added) followed by individual tasks. */
function buildBlocks(list: DailyTask[]): TaskBlock[] {
  const byGroup = new Map<string, DailyTask[]>();
  const individual: DailyTask[] = [];
  for (const t of list) {
    const g = groupOf(t);
    if (!g) {
      individual.push(t);
      continue;
    }
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g)!.push(t);
  }
  const groups: TaskBlock[] = [...byGroup.entries()]
    .sort(([a], [b]) => a.localeCompare(b, undefined, { sensitivity: "base" }))
    .map(([g, ts]) => ({
      key: g,
      group: g,
      tasks: [...ts].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    }));
  return individual.length
    ? [...groups, { key: INDIVIDUAL, group: null, tasks: individual }]
    : groups;
}

type TaskFormData = z.infer<typeof taskFormSchema>;

function getWeekDates(baseDate: Date): Date[] {
  const dates: Date[] = [];
  const day = baseDate.getDay();
  const monday = new Date(baseDate);
  monday.setDate(baseDate.getDate() - ((day + 6) % 7));
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    dates.push(d);
  }
  return dates;
}

function getMonthDates(year: number, month: number): Date[] {
  const dates: Date[] = [];
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let i = 1; i <= daysInMonth; i++) {
    dates.push(new Date(year, month, i));
  }
  return dates;
}

/**
 * Local-calendar YYYY-MM-DD for a date.
 * (This used to be `toISOString()`, i.e. the UTC date, so in India a tick
 * between midnight and 05:30 landed on the previous day.)
 */
function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * The key the old code stored for a week: the UTC date of the local-midnight
 * Monday — the Sunday before in India, the Monday itself in UTC or west of it.
 */
function legacyWeekKey(weekStart: Date): string {
  return weekStart.toISOString().split("T")[0];
}

/**
 * Completion key to read/toggle for a week. A tick saved in the old format is
 * still recognised, and tapping it sends that exact key so it can be un-ticked.
 */
function weekKey(task: DailyTask, weekStart: Date): string {
  const key = formatDateKey(weekStart);
  if (task.completions.includes(key)) return key;
  const legacy = legacyWeekKey(weekStart);
  return task.completions.includes(legacy) ? legacy : key;
}

/** Week start dates (Mondays) that touch the month of `currentDate`. */
function getWeeksInMonth(currentDate: Date): Date[] {
  const weeks: Date[] = [];
  const firstDay = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    1
  );
  let monday = new Date(firstDay);
  const dayOfWeek = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - dayOfWeek);

  // Stop at the end of the viewed month. (The old month-only comparison
  // ignored the year, so December kept looping into the next year and
  // showed a bogus extra week.)
  const lastDay = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0, 23, 59, 59);
  while (monday.getTime() <= lastDay.getTime()) {
    if (
      monday.getMonth() === currentDate.getMonth() ||
      new Date(monday.getTime() + 6 * 86400000).getMonth() ===
        currentDate.getMonth()
    ) {
      weeks.push(new Date(monday));
    }
    monday = new Date(monday.getTime() + 7 * 86400000);
    if (weeks.length >= 6) break;
  }
  return weeks;
}

interface PeriodNavProps {
  label: string;
  unit: string;
  onPrev: () => void;
  onNext: () => void;
  onToday?: () => void;
  /** full-width pill used inside the card body on phones */
  bar?: boolean;
  className?: string;
}

/** Compact prev / label / next navigator (optional "Today" jump). */
function PeriodNav({ label, unit, onPrev, onNext, onToday, bar = false, className }: PeriodNavProps) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-1",
        bar && "rounded-2xl bg-muted p-1",
        className
      )}
    >
      <Button
        variant="ghost"
        size={bar ? "icon" : "icon-sm"}
        className={bar ? "shrink-0 rounded-xl" : "shrink-0"}
        aria-label={`Previous ${unit}`}
        onClick={onPrev}
      >
        <ChevronLeft />
      </Button>
      <span
        className={cn(
          "num truncate px-1 text-center text-[13px] font-semibold",
          bar ? "min-w-0 flex-1" : "min-w-[6.5rem]"
        )}
      >
        {label}
      </span>
      <Button
        variant="ghost"
        size={bar ? "icon" : "icon-sm"}
        className={bar ? "shrink-0 rounded-xl" : "shrink-0"}
        aria-label={`Next ${unit}`}
        onClick={onNext}
      >
        <ChevronRight />
      </Button>
      {onToday && (
        <Button
          variant={bar ? "outline" : "soft"}
          size="xs"
          className={cn("ml-1 shrink-0", bar && "h-9 rounded-xl px-3")}
          onClick={onToday}
        >
          Today
        </Button>
      )}
    </div>
  );
}

export default function DailyTasksPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<DailyTask | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  // Grouping UI state (collapsed blocks + view filter are remembered per device)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [viewFilter, setViewFilter] = useState<string>("all");
  const [groupDialog, setGroupDialog] = useState<{ open: boolean; original: string | null }>({ open: false, original: null });
  const [groupName, setGroupName] = useState("");
  const [groupMembers, setGroupMembers] = useState<Set<string>>(new Set());
  const [groupError, setGroupError] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tasks, isLoading } = useQuery({
    queryKey: ["/api/daily-tasks"],
    queryFn: () => api.get<DailyTask[]>("/daily-tasks"),
  });

  useEffect(() => {
    try {
      setCollapsed(new Set(JSON.parse(localStorage.getItem(COLLAPSE_KEY) || "[]")));
      const f = localStorage.getItem(FILTER_KEY);
      if (f) setViewFilter(f);
    } catch {}
  }, []);

  const saveCollapsed = (next: Set<string>) => {
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...next]));
    } catch {}
  };

  const toggleCollapsed = (key: string) => {
    const next = new Set(collapsed);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    saveCollapsed(next);
  };

  const changeFilter = (value: string) => {
    setViewFilter(value);
    try {
      localStorage.setItem(FILTER_KEY, value);
    } catch {}
  };

  /** Existing group names (unique, A–Z). */
  const existingGroups = (): string[] =>
    [...new Set((tasks || []).map(groupOf).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: "base" })
    );

  /** Reuse an existing group's spelling when the typed name only differs in case. */
  const normalizeGroup = (name: string | undefined): string => {
    const trimmed = (name || "").trim();
    if (!trimmed) return "";
    return existingGroups().find((g) => g.toLowerCase() === trimmed.toLowerCase()) ?? trimmed;
  };

  const form = useForm<TaskFormData>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      taskName: "",
      frequency: "daily",
      startDate: formatDateKey(new Date()),
      group: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: TaskFormData) => {
      const group = normalizeGroup(data.group);
      return api.post<DailyTask>("/daily-tasks", {
        taskName: data.taskName,
        frequency: data.frequency,
        startDate: data.startDate,
        ...(group ? { group } : {}),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/daily-tasks"] });
      toast({ title: "Task added", description: "Your task has been created." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create task",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: TaskFormData) =>
      api.put<DailyTask>(`/daily-tasks/${selectedTask?.id}`, {
        taskName: data.taskName,
        frequency: data.frequency,
        group: normalizeGroup(data.group), // "" = individual task
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/daily-tasks"] });
      toast({ title: "Task updated", description: "Your task has been updated." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update task",
        variant: "destructive",
      });
    },
  });

  /** Moves several tasks in/out of a group in one go. */
  const groupMutation = useMutation({
    mutationFn: async (updates: { id: string; group: string }[]) => {
      await Promise.all(
        updates.map((u) => api.put<DailyTask>(`/daily-tasks/${u.id}`, { group: u.group }))
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/daily-tasks"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update group",
        variant: "destructive",
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ taskId, date }: { taskId: string; date: string }) =>
      api.patch<DailyTask>(`/daily-tasks/${taskId}/toggle`, { date }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/daily-tasks"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to toggle task",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/daily-tasks/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/daily-tasks"] });
      toast({ title: "Task deleted", description: "The task has been removed." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete task",
        variant: "destructive",
      });
    },
  });

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedTask(null);
    form.reset({
      taskName: "",
      frequency: "daily",
      startDate: formatDateKey(new Date()),
      group: "",
    });
  };

  /** New task, optionally pre-filled with a group / frequency. */
  const openAddDialog = (preset?: { group?: string; frequency?: Frequency }) => {
    const filteredGroup = viewFilter !== "all" && viewFilter !== INDIVIDUAL ? viewFilter : "";
    form.reset({
      taskName: "",
      frequency: preset?.frequency ?? "daily",
      startDate: formatDateKey(new Date()),
      group: preset?.group ?? filteredGroup,
    });
    setSelectedTask(null);
    setIsDialogOpen(true);
  };

  const handleEdit = (task: DailyTask) => {
    setSelectedTask(task);
    form.reset({
      taskName: task.taskName,
      frequency: task.frequency,
      startDate: task.startDate,
      group: task.group ?? "",
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: TaskFormData) => {
    if (selectedTask) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  // ── Group management ──────────────────────────────────────────────
  const openGroupDialog = (original: string | null) => {
    setGroupDialog({ open: true, original });
    setGroupName(original ?? "");
    setGroupMembers(
      new Set(original ? (tasks || []).filter((t) => groupOf(t) === original).map((t) => t.id) : [])
    );
    setGroupError(null);
  };

  const closeGroupDialog = () => setGroupDialog({ open: false, original: null });

  const toggleMember = (id: string) => {
    setGroupMembers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setGroupError(null);
  };

  const saveGroup = () => {
    const original = groupDialog.original;
    const typed = groupName.trim();
    if (!typed) return setGroupError("Give the group a name");
    if (typed.length > 40) return setGroupError("Group name must be 40 characters or less");
    if (groupMembers.size === 0) return setGroupError("Pick at least one task for this group");

    // Keep the typed spelling when renaming the same group; otherwise merge
    // into an existing group whose name only differs in case.
    const name =
      original && original.toLowerCase() === typed.toLowerCase() ? typed : normalizeGroup(typed);

    const updates: { id: string; group: string }[] = [];
    for (const t of tasks || []) {
      const current = groupOf(t);
      const selected = groupMembers.has(t.id);
      if (selected && current !== name) updates.push({ id: t.id, group: name });
      if (!selected && original && current === original) updates.push({ id: t.id, group: "" });
    }
    if (updates.length === 0) return closeGroupDialog();

    groupMutation.mutate(updates, {
      onSuccess: () => {
        toast({
          title: original ? "Group updated" : "Group created",
          description: `${groupMembers.size} ${groupMembers.size === 1 ? "task" : "tasks"} in "${name}".`,
        });
        if (original && viewFilter === original) changeFilter(name);
        closeGroupDialog();
      },
    });
  };

  const ungroup = () => {
    const original = groupDialog.original;
    if (!original) return;
    const updates = (tasks || [])
      .filter((t) => groupOf(t) === original)
      .map((t) => ({ id: t.id, group: "" }));
    groupMutation.mutate(updates, {
      onSuccess: () => {
        toast({ title: "Group removed", description: `Tasks from "${original}" are now individual tasks.` });
        if (viewFilter === original) changeFilter("all");
        closeGroupDialog();
      },
    });
  };

  // Navigation
  const navigateWeek = (direction: number) => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + direction * 7);
    setCurrentDate(d);
  };

  const navigateMonth = (direction: number) => {
    const d = new Date(currentDate);
    d.setMonth(d.getMonth() + direction);
    setCurrentDate(d);
  };

  const navigateYear = (direction: number) => {
    const d = new Date(currentDate);
    d.setFullYear(d.getFullYear() + direction);
    setCurrentDate(d);
  };

  const goToToday = () => setCurrentDate(new Date());

  if (isLoading) {
    return <PageLoader />;
  }

  const weekDates = getWeekDates(currentDate);
  const todayKey = formatDateKey(new Date());

  const allGroups = existingGroups();
  const hasGroups = allGroups.length > 0;
  // A remembered filter for a group that no longer exists falls back to "all"
  const activeFilter =
    viewFilter === "all" || viewFilter === INDIVIDUAL || allGroups.includes(viewFilter) ? viewFilter : "all";
  const effectiveFilter = hasGroups ? activeFilter : "all";

  const visibleTasks = (tasks || []).filter((t) => {
    if (effectiveFilter === "all") return true;
    if (effectiveFilter === INDIVIDUAL) return !groupOf(t);
    return groupOf(t) === effectiveFilter;
  });

  const dailyTasks = visibleTasks.filter((t) => t.frequency === "daily");
  const weeklyTasks = visibleTasks.filter((t) => t.frequency === "weekly");
  const monthlyTasks = visibleTasks.filter((t) => t.frequency === "monthly");

  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  const weekLabel = `${weekDates[0].getDate()} ${monthNames[weekDates[0].getMonth()].substring(0, 3)} – ${weekDates[6].getDate()} ${monthNames[weekDates[6].getMonth()].substring(0, 3)}`;
  const monthLabel = `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
  const yearLabel = String(currentDate.getFullYear());

  // Weeks (Mondays) touching the visible month, same for every weekly task
  const monthWeeks = getWeeksInMonth(currentDate);
  const currentWeekKey = formatDateKey(getWeekDates(new Date())[0]);

  // Current period (today / this week / this month) for group progress
  const thisMonday = getWeekDates(new Date())[0];
  thisMonday.setHours(0, 0, 0, 0);
  const now = new Date();
  const thisMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const doneThisPeriod = (freq: Frequency, t: DailyTask) =>
    freq === "daily"
      ? t.completions.includes(todayKey)
      : freq === "weekly"
      ? t.completions.includes(weekKey(t, thisMonday))
      : t.completions.includes(thisMonthKey);
  const periodWord: Record<Frequency, string> = { daily: "today", weekly: "this week", monthly: "this month" };

  const sectionBlocks: Record<Frequency, TaskBlock[]> = {
    daily: buildBlocks(dailyTasks),
    weekly: buildBlocks(weeklyTasks),
    monthly: buildBlocks(monthlyTasks),
  };
  // Headers only appear once at least one group exists in that section
  const headerKeys = (Object.keys(sectionBlocks) as Frequency[]).flatMap((f) => {
    const blocks = sectionBlocks[f];
    return blocks.some((b) => b.group !== null) ? blocks.map((b) => `${f}:${b.key}`) : [];
  });
  const anyOpen = headerKeys.some((k) => !collapsed.has(k));

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const formGroup = form.watch("group") || "";

  const renderActions = (task: DailyTask) => (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Edit ${task.taskName}`}
        onClick={() => handleEdit(task)}
      >
        <Edit2 />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete ${task.taskName}`}
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setDeleteConfirm({ open: true, id: task.id })}
      >
        <Trash2 />
      </Button>
    </div>
  );

  const renderCount = (done: number, total: number, suffix: string) => (
    <p className="mt-0.5 text-xs text-muted-foreground">
      <span className={cn("num font-bold", done > 0 && done === total ? "text-success" : "text-foreground")}>
        {done}/{total}
      </span>{" "}
      {suffix}
    </p>
  );

  // ── Per-frequency task lists. `flat` = rows inside a group block ──
  const renderDailyList = (list: DailyTask[], flat: boolean) => (
    <>
      {/* Phones: one card per task */}
      <ul className={cn("md:hidden", flat ? "divide-y" : "space-y-3")}>
        {list.map((task) => {
          const done = weekDates.filter((d) => task.completions.includes(formatDateKey(d))).length;
          return (
            <li
              key={task.id}
              className={cn("min-w-0", flat ? "px-3.5 py-3" : "rounded-2xl border bg-card p-3.5 shadow-sm")}
            >
              <div className="flex min-w-0 items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold leading-snug">{task.taskName}</p>
                  {renderCount(done, 7, "this week")}
                </div>
                {renderActions(task)}
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1">
                {weekDates.map((date, i) => {
                  const key = formatDateKey(date);
                  const isCompleted = task.completions.includes(key);
                  const isToday = key === todayKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-label={`${task.taskName} ${dayNames[i]} ${date.getDate()}`}
                      aria-pressed={isCompleted}
                      onClick={() => toggleMutation.mutate({ taskId: task.id, date: key })}
                      className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl py-1 transition-transform active:scale-95"
                    >
                      <span
                        className={cn(
                          "text-[10px] font-semibold uppercase leading-none",
                          isToday ? "text-primary" : "text-muted-foreground"
                        )}
                      >
                        {dayNames[i]}
                      </span>
                      <span
                        className={cn(
                          "flex aspect-square w-full max-w-8 items-center justify-center rounded-full border-2 text-[11px] font-semibold transition-colors",
                          isCompleted
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/25 text-muted-foreground",
                          isToday && "ring-2 ring-primary/50 ring-offset-2 ring-offset-card"
                        )}
                      >
                        {isCompleted ? <Check className="h-4 w-4" strokeWidth={3} /> : date.getDate()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>

      {/* md+: table */}
      <div className={cn("hidden md:block", !flat && "overflow-hidden rounded-2xl border")}>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="min-w-[10rem] px-3">Task</TableHead>
              {weekDates.map((date, i) => {
                const key = formatDateKey(date);
                const isToday = key === todayKey;
                return (
                  <TableHead
                    key={key}
                    className={cn("min-w-[3.25rem] px-1 py-2 text-center", isToday && "bg-primary/10")}
                  >
                    <div className="text-[11px]">{dayNames[i]}</div>
                    <div
                      className={cn(
                        "num mt-0.5 text-sm normal-case tracking-normal",
                        isToday ? "font-bold text-primary" : "text-foreground"
                      )}
                    >
                      {date.getDate()}
                    </div>
                  </TableHead>
                );
              })}
              <TableHead className="w-[5.5rem] px-3" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((task) => {
              const done = weekDates.filter((d) => task.completions.includes(formatDateKey(d))).length;
              return (
                <TableRow key={task.id}>
                  <TableCell className="px-3 py-2.5">
                    <p className="break-words text-sm font-semibold">{task.taskName}</p>
                    {renderCount(done, 7, "this week")}
                  </TableCell>
                  {weekDates.map((date, i) => {
                    const key = formatDateKey(date);
                    const isCompleted = task.completions.includes(key);
                    const isToday = key === todayKey;
                    return (
                      <TableCell
                        key={key}
                        className={cn("px-1 py-2.5 text-center", isToday && "bg-primary/10")}
                      >
                        <button
                          type="button"
                          aria-label={`${task.taskName} ${dayNames[i]} ${date.getDate()}`}
                          aria-pressed={isCompleted}
                          onClick={() => toggleMutation.mutate({ taskId: task.id, date: key })}
                          className={cn(
                            "mx-auto flex h-9 w-9 items-center justify-center rounded-full border-2 transition-all active:scale-90",
                            isCompleted
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/25 hover:border-primary/60 hover:bg-primary/5"
                          )}
                        >
                          {isCompleted && <Check className="h-4 w-4" strokeWidth={3} />}
                        </button>
                      </TableCell>
                    );
                  })}
                  <TableCell className="px-3 py-2.5">{renderActions(task)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );

  const renderWeeklyList = (list: DailyTask[], flat: boolean) => (
    <div className={flat ? "divide-y" : "space-y-3"}>
      {list.map((task) => {
        const done = monthWeeks.filter((w) => task.completions.includes(weekKey(task, w))).length;
        return (
          <div
            key={task.id}
            className={cn("min-w-0", flat ? "px-3.5 py-3.5 sm:px-4" : "rounded-2xl border bg-card p-3.5 shadow-sm sm:p-4")}
          >
            <div className="mb-3 flex min-w-0 items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold leading-snug">{task.taskName}</p>
                {renderCount(done, monthWeeks.length, "this month")}
              </div>
              {renderActions(task)}
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {monthWeeks.map((weekStart) => {
                const weekEnd = new Date(weekStart.getTime() + 6 * 86400000);
                const key = weekKey(task, weekStart);
                const isCompleted = task.completions.includes(key);
                const isCurrentWeek = currentWeekKey === formatDateKey(weekStart);

                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isCompleted}
                    onClick={() => toggleMutation.mutate({ taskId: task.id, date: key })}
                    className={cn(
                      "flex min-h-[3.25rem] min-w-0 flex-col items-center justify-center rounded-xl border-2 px-1 py-2 transition-all active:scale-95",
                      isCompleted
                        ? "border-primary bg-primary text-primary-foreground"
                        : isCurrentWeek
                        ? "border-primary/50 bg-primary/5"
                        : "border-muted-foreground/20 hover:border-primary/50"
                    )}
                  >
                    <div className="num flex items-center gap-1 text-[13px] font-semibold leading-tight">
                      {isCompleted && <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={3} />}
                      <span className="truncate">
                        {weekStart.getDate()}-{weekEnd.getDate()}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] leading-none opacity-75">
                      {monthNames[weekStart.getMonth()].substring(0, 3)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );

  const renderMonthlyList = (list: DailyTask[], flat: boolean) => (
    <div className={flat ? "divide-y" : "space-y-3"}>
      {list.map((task) => {
        const monthKeys = monthNames.map(
          (_, index) => `${currentDate.getFullYear()}-${String(index + 1).padStart(2, "0")}-01`
        );
        const done = monthKeys.filter((k) => task.completions.includes(k)).length;
        return (
          <div
            key={task.id}
            className={cn("min-w-0", flat ? "px-3.5 py-3.5 sm:px-4" : "rounded-2xl border bg-card p-3.5 shadow-sm sm:p-4")}
          >
            <div className="mb-3 flex min-w-0 items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold leading-snug">{task.taskName}</p>
                {renderCount(done, 12, "this year")}
              </div>
              {renderActions(task)}
            </div>
            <div className="grid grid-cols-3 gap-2 xs:grid-cols-4 sm:grid-cols-6">
              {monthNames.map((monthName, index) => {
                const key = monthKeys[index];
                const isCompleted = task.completions.includes(key);
                const isCurrentMonth =
                  new Date().getMonth() === index && new Date().getFullYear() === currentDate.getFullYear();

                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isCompleted}
                    aria-label={`${task.taskName} ${monthName} ${currentDate.getFullYear()}`}
                    onClick={() => toggleMutation.mutate({ taskId: task.id, date: key })}
                    className={cn(
                      "flex h-11 min-w-0 items-center justify-center gap-1 rounded-xl border-2 px-1 text-[13px] font-semibold transition-all active:scale-95",
                      isCompleted
                        ? "border-primary bg-primary text-primary-foreground"
                        : isCurrentMonth
                        ? "border-primary/50 bg-primary/5"
                        : "border-muted-foreground/20 hover:border-primary/50"
                    )}
                  >
                    {isCompleted && <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={3} />}
                    {monthName.substring(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );

  /**
   * A section's tasks as collapsible group blocks + an "Individual tasks"
   * block. With no groups in the section it renders the plain list.
   */
  const renderSection = (
    freq: Frequency,
    renderList: (list: DailyTask[], flat: boolean) => React.ReactNode
  ) => {
    const blocks = sectionBlocks[freq];
    if (!blocks.some((b) => b.group !== null)) {
      return renderList(blocks[0]?.tasks ?? [], false);
    }
    return (
      <div className="space-y-3">
        {blocks.map((block) => {
          const ck = `${freq}:${block.key}`;
          const isOpen = !collapsed.has(ck);
          const total = block.tasks.length;
          const done = block.tasks.filter((t) => doneThisPeriod(freq, t)).length;
          const allDone = total > 0 && done === total;
          const isGroup = block.group !== null;
          const label = isGroup ? block.group! : "Individual tasks";
          const testKey = isGroup ? block.group!.toLowerCase().replace(/\s+/g, "-") : "individual";

          return (
            <div
              key={block.key}
              className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm"
              data-testid={`group-block-${freq}-${testKey}`}
            >
              <div className="relative flex min-w-0 items-center gap-1 pr-1.5">
                <button
                  type="button"
                  onClick={() => toggleCollapsed(ck)}
                  aria-expanded={isOpen}
                  className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-accent/50 sm:px-4"
                  data-testid={`button-group-toggle-${freq}-${testKey}`}
                >
                  <span
                    className={cn(
                      "hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl xs:flex",
                      isGroup ? "bg-violet/10 text-violet" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {isGroup ? <Layers className="h-[18px] w-[18px]" /> : <ListTodo className="h-[18px] w-[18px]" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold sm:text-[15px]">{label}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="shrink-0">
                        {total} {total === 1 ? "task" : "tasks"}
                      </span>
                      <span aria-hidden>·</span>
                      <span className={cn("num truncate font-semibold", allDone ? "text-success" : "text-foreground")}>
                        {allDone ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> All done {periodWord[freq]}
                          </span>
                        ) : (
                          `${done}/${total} ${periodWord[freq]}`
                        )}
                      </span>
                    </span>
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
                      isOpen && "rotate-180"
                    )}
                  />
                </button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={isGroup ? `Add task to ${label}` : "Add individual task"}
                  onClick={() => openAddDialog({ group: block.group ?? "", frequency: freq })}
                  data-testid={`button-group-add-${freq}-${testKey}`}
                >
                  <Plus />
                </Button>
                {isGroup && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit group ${label}`}
                    onClick={() => openGroupDialog(block.group)}
                    data-testid={`button-edit-group-${testKey}`}
                  >
                    <Edit2 />
                  </Button>
                )}
                {/* period progress */}
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-muted" aria-hidden>
                  <span
                    className={cn("block h-full transition-[width] duration-500", allDone ? "bg-success" : "bg-primary")}
                    style={{ width: `${total ? (done / total) * 100 : 0}%` }}
                  />
                </span>
              </div>
              {isOpen && <div className="border-t">{renderList(block.tasks, true)}</div>}
            </div>
          );
        })}
      </div>
    );
  };

  const filterChips: { value: string; label: string; count: number; icon?: typeof Layers }[] = [
    { value: "all", label: "All", count: tasks?.length ?? 0 },
    ...allGroups.map((g) => ({
      value: g,
      label: g,
      count: (tasks || []).filter((t) => groupOf(t) === g).length,
      icon: Layers,
    })),
    {
      value: INDIVIDUAL,
      label: "Individual",
      count: (tasks || []).filter((t) => !groupOf(t)).length,
      icon: ListTodo,
    },
  ].filter((c) => c.value === "all" || c.count > 0);

  // Group dialog list: daily → weekly → monthly, then A–Z
  const groupDialogTasks = [...(tasks || [])].sort(
    (a, b) => FREQ_ORDER[a.frequency] - FREQ_ORDER[b.frequency] || a.taskName.localeCompare(b.taskName)
  );

  return (
    <PageContainer>
      <PageHeader
        title="Daily Task Sheet"
        description="Track your daily, weekly, and monthly tasks"
        icon={ClipboardCheck}
        iconTone="bg-violet/10 text-violet"
        data-testid="text-daily-tasks-title"
        actions={
          <>
            {!!tasks?.length && (
              <Button variant="outline" onClick={() => openGroupDialog(null)} data-testid="button-new-group">
                <Layers className="h-4 w-4" />
                New group
              </Button>
            )}
            <Button
              className="hidden md:inline-flex"
              onClick={() => openAddDialog()}
              data-testid="button-add-task"
            >
              <Plus className="h-4 w-4" />
              Add Task
            </Button>
          </>
        }
      />
      <Fab onClick={() => openAddDialog()} label="Add task" data-testid="fab-add-task" />

      {/* View filter: all / one group / individual tasks */}
      {hasGroups && (
        <div className="flex min-w-0 flex-wrap items-center gap-2" role="tablist" aria-label="Filter tasks by group">
          {filterChips.map((chip) => {
            const active = effectiveFilter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => changeFilter(chip.value)}
                className={cn(
                  "inline-flex h-9 max-w-full items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-all active:scale-95",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "bg-card text-foreground hover:bg-accent"
                )}
                data-testid={`filter-group-${chip.value === INDIVIDUAL ? "individual" : chip.value.toLowerCase().replace(/\s+/g, "-")}`}
              >
                {chip.icon && <chip.icon className="h-3.5 w-3.5 shrink-0" />}
                <span className="truncate">{chip.label}</span>
                <span
                  className={cn(
                    "num shrink-0 rounded-full px-1.5 text-[11px] font-bold leading-5",
                    active ? "bg-white/20" : "bg-muted text-muted-foreground"
                  )}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
          {headerKeys.length > 0 && (
            <button
              type="button"
              onClick={() => saveCollapsed(anyOpen ? new Set([...collapsed, ...headerKeys]) : new Set())}
              className="ml-auto inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              data-testid="button-toggle-all-groups"
            >
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", anyOpen && "rotate-180")} />
              {anyOpen ? "Collapse all" : "Expand all"}
            </button>
          )}
        </div>
      )}

      {/* Add / edit task */}
      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => !open && handleCloseDialog()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedTask ? "Edit Task" : "Add New Task"}
            </DialogTitle>
            <DialogDescription>
              {selectedTask
                ? "Update your task details"
                : "Create a recurring task to track"}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-4"
          >
            <FormField
              label="Task Name"
              htmlFor="taskName"
              error={form.formState.errors.taskName?.message}
            >
              <Input
                id="taskName"
                placeholder="e.g., Save 200 rupees, Exercise, Read 10 pages"
                {...form.register("taskName")}
              />
            </FormField>
            <FormField label="Frequency" htmlFor="frequency">
              <Select
                value={form.watch("frequency")}
                onValueChange={(value) =>
                  form.setValue(
                    "frequency",
                    value as "daily" | "weekly" | "monthly"
                  )
                }
              >
                <SelectTrigger id="frequency">
                  <SelectValue placeholder="Select frequency" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              label="Group"
              optional
              htmlFor="taskGroup"
              error={form.formState.errors.group?.message}
              hint={!allGroups.length ? "Group related tasks, e.g. the five prayers under \"Solath\"." : undefined}
            >
              <div className="relative min-w-0">
                <Layers className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="taskGroup"
                  placeholder="No group (individual task)"
                  maxLength={40}
                  className="pl-10"
                  {...form.register("group")}
                  data-testid="input-task-group"
                />
              </div>
              {allGroups.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {allGroups.map((g) => {
                    const active = normalizeGroup(formGroup) === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => form.setValue("group", active ? "" : g, { shouldValidate: true })}
                        aria-pressed={active}
                        className={cn(
                          "inline-flex h-8 max-w-full items-center gap-1 rounded-full border px-3 text-xs font-semibold transition-all active:scale-95",
                          active
                            ? "border-violet/40 bg-violet/10 text-violet"
                            : "bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        {active ? <Check className="h-3 w-3 shrink-0" strokeWidth={3} /> : <Layers className="h-3 w-3 shrink-0" />}
                        <span className="truncate">{g}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </FormField>
            {!selectedTask && (
              <FormField
                label="Start Date"
                htmlFor="startDate"
                error={form.formState.errors.startDate?.message}
              >
                <Input
                  id="startDate"
                  type="date"
                  {...form.register("startDate")}
                />
              </FormField>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={handleCloseDialog}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <LoadingSpinner size="sm" />
                ) : selectedTask ? (
                  "Update Task"
                ) : (
                  "Add Task"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create / edit group */}
      <Dialog open={groupDialog.open} onOpenChange={(open) => !open && closeGroupDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{groupDialog.original ? "Edit Group" : "New Group"}</DialogTitle>
            <DialogDescription>
              {groupDialog.original
                ? "Rename the group or change which tasks belong to it."
                : "Name a group and pick the tasks that belong together."}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveGroup();
            }}
            className="space-y-4"
          >
            <FormField label="Group name" htmlFor="groupName">
              <div className="relative min-w-0">
                <Layers className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="groupName"
                  placeholder="e.g., Solath"
                  maxLength={40}
                  className="pl-10"
                  value={groupName}
                  onChange={(e) => {
                    setGroupName(e.target.value);
                    setGroupError(null);
                  }}
                  data-testid="input-group-name"
                />
              </div>
            </FormField>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-foreground/85">Tasks in this group</span>
                <span className="num text-xs text-muted-foreground">{groupMembers.size} selected</span>
              </div>
              <ul className="divide-y overflow-hidden rounded-2xl border" data-testid="list-group-members">
                {groupDialogTasks.map((t) => {
                  const selected = groupMembers.has(t.id);
                  const current = groupOf(t);
                  const elsewhere = current && current !== groupDialog.original ? current : "";
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={selected}
                        onClick={() => toggleMember(t.id)}
                        className={cn(
                          "flex min-h-[3.25rem] w-full min-w-0 items-center gap-3 px-3.5 py-2.5 text-left transition-colors",
                          selected ? "bg-primary/5" : "hover:bg-accent/60"
                        )}
                        data-testid={`checkbox-group-member-${t.id}`}
                      >
                        <span
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors",
                            selected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/30"
                          )}
                        >
                          {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{t.taskName}</span>
                          {elsewhere && (
                            <span className="block truncate text-[11px] text-warning">
                              {selected ? "Moves from" : "In"} “{elsewhere}”
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          {FREQ_LABEL[t.frequency]}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {groupError && (
              <p role="alert" className="text-[13px] font-medium text-destructive">
                {groupError}
              </p>
            )}

            {groupDialog.original && (
              <button
                type="button"
                onClick={ungroup}
                disabled={groupMutation.isPending}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-destructive/30 py-3 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-50"
                data-testid="button-ungroup"
              >
                <Layers className="h-4 w-4" />
                Ungroup — keep tasks as individual
              </button>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeGroupDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={groupMutation.isPending} data-testid="button-save-group">
                {groupMutation.isPending ? (
                  <LoadingSpinner size="sm" />
                ) : groupDialog.original ? (
                  "Save Group"
                ) : (
                  "Create Group"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {!tasks || tasks.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardCheck}
            title="No tasks yet"
            description="Start adding daily, weekly, or monthly tasks to track your habits and goals."
            actionLabel="Add First Task"
            onAction={() => openAddDialog()}
          />
        </Card>
      ) : (
        <div className="space-y-5 sm:space-y-6">
          {/* Daily Tasks - Week View */}
          {dailyTasks.length > 0 && (
            <SectionCard
              title="Daily Tasks"
              description={`${dailyTasks.length} ${dailyTasks.length === 1 ? "task" : "tasks"}`}
              icon={ClipboardCheck}
              iconTone="bg-info/10 text-info"
              action={
                <PeriodNav
                  className="hidden sm:flex"
                  label={weekLabel}
                  unit="week"
                  onPrev={() => navigateWeek(-1)}
                  onNext={() => navigateWeek(1)}
                  onToday={goToToday}
                />
              }
            >
              <PeriodNav
                bar
                className="mb-3 sm:hidden"
                label={weekLabel}
                unit="week"
                onPrev={() => navigateWeek(-1)}
                onNext={() => navigateWeek(1)}
                onToday={goToToday}
              />
              {renderSection("daily", renderDailyList)}
            </SectionCard>
          )}

          {/* Weekly Tasks */}
          {weeklyTasks.length > 0 && (
            <SectionCard
              title="Weekly Tasks"
              description={`${weeklyTasks.length} ${weeklyTasks.length === 1 ? "task" : "tasks"}`}
              icon={ClipboardCheck}
              iconTone="bg-violet/10 text-violet"
              action={
                <PeriodNav
                  className="hidden sm:flex"
                  label={monthLabel}
                  unit="month"
                  onPrev={() => navigateMonth(-1)}
                  onNext={() => navigateMonth(1)}
                />
              }
            >
              <PeriodNav
                bar
                className="mb-3 sm:hidden"
                label={monthLabel}
                unit="month"
                onPrev={() => navigateMonth(-1)}
                onNext={() => navigateMonth(1)}
              />
              {renderSection("weekly", renderWeeklyList)}
            </SectionCard>
          )}

          {/* Monthly Tasks */}
          {monthlyTasks.length > 0 && (
            <SectionCard
              title="Monthly Tasks"
              description={`${monthlyTasks.length} ${monthlyTasks.length === 1 ? "task" : "tasks"}`}
              icon={ClipboardCheck}
              iconTone="bg-success/10 text-success"
              action={
                <PeriodNav
                  className="hidden sm:flex"
                  label={yearLabel}
                  unit="year"
                  onPrev={() => navigateYear(-1)}
                  onNext={() => navigateYear(1)}
                />
              }
            >
              <PeriodNav
                bar
                className="mb-3 sm:hidden"
                label={yearLabel}
                unit="year"
                onPrev={() => navigateYear(-1)}
                onNext={() => navigateYear(1)}
              />
              {renderSection("monthly", renderMonthlyList)}
            </SectionCard>
          )}
        </div>
      )}

      <ConfirmationModal
        open={deleteConfirm.open}
        onOpenChange={(open) => setDeleteConfirm({ open, id: open ? deleteConfirm.id : null })}
        onConfirm={() => deleteConfirm.id && deleteMutation.mutate(deleteConfirm.id)}
        variant="delete"
        title="Delete Task"
        description="Are you sure you want to delete this task? All completion history will be lost and this action cannot be undone."
        isLoading={deleteMutation.isPending}
      />
    </PageContainer>
  );
}
