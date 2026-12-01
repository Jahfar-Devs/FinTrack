"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import {
  Bell,
  BellOff,
  Plus,
  Trash2,
  Pencil,
  CalendarClock,
  Clock,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageLoader } from "@/components/LoadingSpinner";
import { PageContainer, PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { FormField } from "@/components/FormField";
import { Fab } from "@/components/Fab";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Reminder, InsertReminder } from "@shared/schema";

type RemindBeforeOption = {
  label: string;
  value: string;
};

const REMIND_BEFORE_OPTIONS: RemindBeforeOption[] = [
  { label: "On the event day (morning 8 AM)", value: "same_day_morning" },
  { label: "1 hour before", value: "1h" },
  { label: "3 hours before", value: "3h" },
  { label: "6 hours before", value: "6h" },
  { label: "1 day before", value: "1d" },
  { label: "2 days before", value: "2d" },
  { label: "1 week before", value: "1w" },
];

function calcRemindAt(eventDate: string, eventTime: string, remindBefore: string): string {
  const [year, month, day] = eventDate.split("-").map(Number);
  const [hour, minute] = eventTime ? eventTime.split(":").map(Number) : [0, 0];

  // Base event datetime (local)
  const eventDt = new Date(year, month - 1, day, hour || 0, minute || 0, 0, 0);

  switch (remindBefore) {
    case "same_day_morning": {
      const d = new Date(year, month - 1, day, 8, 0, 0, 0);
      return d.toISOString();
    }
    case "1h":
      return new Date(eventDt.getTime() - 60 * 60 * 1000).toISOString();
    case "3h":
      return new Date(eventDt.getTime() - 3 * 60 * 60 * 1000).toISOString();
    case "6h":
      return new Date(eventDt.getTime() - 6 * 60 * 60 * 1000).toISOString();
    case "1d":
      return new Date(eventDt.getTime() - 24 * 60 * 60 * 1000).toISOString();
    case "2d":
      return new Date(eventDt.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
    case "1w":
      return new Date(eventDt.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    default:
      return new Date(year, month - 1, day, 8, 0, 0, 0).toISOString();
  }
}

/** Select value meaning "leave the saved remind time as it is" (edit only). */
const KEEP_REMIND_AT = "keep";

const defaultForm = {
  title: "",
  description: "",
  eventDate: "",
  eventTime: "",
  remindBefore: "same_day_morning",
};

export default function RemindersPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [form, setForm] = useState({ ...defaultForm });

  const { data: reminders = [], isLoading } = useQuery({
    queryKey: ["/api/reminders"],
    queryFn: () => api.get<Reminder[]>("/reminders"),
  });

  const createMutation = useMutation({
    mutationFn: (data: InsertReminder) => api.post<Reminder>("/reminders", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reminders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reminders/pending"] });
      toast({ title: "Reminder created!" });
      handleCloseDialog();
    },
    onError: () => toast({ title: "Failed to create reminder", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<InsertReminder> }) =>
      api.put<Reminder>(`/reminders/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reminders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reminders/pending"] });
      toast({ title: "Reminder updated!" });
      handleCloseDialog();
    },
    onError: () => toast({ title: "Failed to update reminder", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/reminders/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reminders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reminders/pending"] });
      toast({ title: "Reminder deleted" });
    },
    onError: () => toast({ title: "Failed to delete reminder", variant: "destructive" }),
  });

  const handleOpenCreate = () => {
    setEditingReminder(null);
    setForm({ ...defaultForm });
    setDialogOpen(true);
  };

  const handleOpenEdit = (reminder: Reminder) => {
    setEditingReminder(reminder);
    // Pre-select the option that produced the saved remind time. Before, this
    // was always "same day 8 AM", so saving an edit silently moved the reminder.
    const matched = REMIND_BEFORE_OPTIONS.find(
      (o) => calcRemindAt(reminder.eventDate, reminder.eventTime ?? "", o.value) === reminder.remindAt
    );
    setForm({
      title: reminder.title,
      description: reminder.description ?? "",
      eventDate: reminder.eventDate,
      eventTime: reminder.eventTime ?? "",
      remindBefore: matched?.value ?? KEEP_REMIND_AT,
    });
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingReminder(null);
    setForm({ ...defaultForm });
  };

  const handleSubmit = () => {
    if (!form.title.trim() || !form.eventDate) {
      toast({ title: "Title and event date are required", variant: "destructive" });
      return;
    }

    const remindAt =
      form.remindBefore === KEEP_REMIND_AT && editingReminder
        ? editingReminder.remindAt
        : calcRemindAt(form.eventDate, form.eventTime, form.remindBefore);

    const payload: InsertReminder = {
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      eventDate: form.eventDate,
      eventTime: form.eventTime || undefined,
      remindAt,
    };

    if (editingReminder) {
      updateMutation.mutate({ id: editingReminder.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const pending = reminders.filter((r) => r.status === "pending");
  const dismissed = reminders.filter((r) => r.status === "dismissed");

  const formatRemindAt = (iso: string) => {
    try {
      return format(parseISO(iso), "dd MMM yyyy, hh:mm a");
    } catch {
      return iso;
    }
  };

  const formatEventDate = (date: string, time?: string) => {
    try {
      const d = format(parseISO(date), "dd MMM yyyy");
      return time ? `${d} at ${time}` : d;
    } catch {
      return time ? `${date} at ${time}` : date;
    }
  };

  if (isLoading) {
    return <PageLoader />;
  }

  return (
    <PageContainer className="mx-auto w-full max-w-3xl">
      <PageHeader
        title="Reminders"
        description="Set event reminders — get a popup when you open the app"
        icon={Bell}
        iconTone="bg-warning/15 text-warning"
        data-testid="text-reminders-title"
        actions={
          <Button className="hidden md:inline-flex" onClick={handleOpenCreate} data-testid="button-add-reminder">
            <Plus className="h-4 w-4" />
            New Reminder
          </Button>
        }
      />

      {reminders.length === 0 ? (
        <Card>
          <EmptyState
            icon={Bell}
            title="No reminders yet"
            description="Create your first one and get a popup when you open the app."
            actionLabel="New Reminder"
            onAction={handleOpenCreate}
          />
        </Card>
      ) : (
        <div className="space-y-6 sm:space-y-7">
          {/* Pending */}
          {pending.length > 0 && (
            <section data-testid="section-pending-reminders">
              <SectionTitle icon={Bell} tone="bg-warning/15 text-warning" label="Pending" count={pending.length} />
              <div className="space-y-3">
                {pending.map((r) => (
                  <ReminderCard
                    key={r.id}
                    reminder={r}
                    onEdit={handleOpenEdit}
                    onDelete={(id) => deleteMutation.mutate(id)}
                    formatRemindAt={formatRemindAt}
                    formatEventDate={formatEventDate}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Dismissed */}
          {dismissed.length > 0 && (
            <section data-testid="section-dismissed-reminders">
              <SectionTitle icon={BellOff} tone="bg-muted text-muted-foreground" label="Dismissed" count={dismissed.length} />
              <div className="space-y-3">
                {dismissed.map((r) => (
                  <ReminderCard
                    key={r.id}
                    reminder={r}
                    onEdit={handleOpenEdit}
                    onDelete={(id) => deleteMutation.mutate(id)}
                    formatRemindAt={formatRemindAt}
                    formatEventDate={formatEventDate}
                    muted
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <Fab onClick={handleOpenCreate} label="New reminder" data-testid="fab-add-reminder" />

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingReminder ? "Edit Reminder" : "New Reminder"}
            </DialogTitle>
            <DialogDescription>
              {editingReminder ? "Update the event details" : "Pick an event and when to be reminded"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <FormField
              label={<>Event Title <span className="text-destructive">*</span></>}
              htmlFor="title"
            >
              <Input
                id="title"
                placeholder="e.g. Doctor appointment"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </FormField>

            <FormField label="Description" htmlFor="description" optional>
              <Textarea
                id="description"
                placeholder="Add notes or details..."
                rows={2}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label={<>Event Date <span className="text-destructive">*</span></>}
                htmlFor="eventDate"
              >
                <Input
                  id="eventDate"
                  type="date"
                  value={form.eventDate}
                  onChange={(e) => setForm((f) => ({ ...f, eventDate: e.target.value }))}
                />
              </FormField>
              <FormField label="Event Time" htmlFor="eventTime" optional>
                <Input
                  id="eventTime"
                  type="time"
                  value={form.eventTime}
                  onChange={(e) => setForm((f) => ({ ...f, eventTime: e.target.value }))}
                />
              </FormField>
            </div>

            <FormField label="Remind Me" htmlFor="remindBefore">
              <Select
                value={form.remindBefore}
                onValueChange={(v) => setForm((f) => ({ ...f, remindBefore: v }))}
              >
                <SelectTrigger id="remindBefore">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {editingReminder && form.remindBefore === KEEP_REMIND_AT && (
                    <SelectItem value={KEEP_REMIND_AT}>
                      Keep current ({formatRemindAt(editingReminder.remindAt)})
                    </SelectItem>
                  )}
                  {REMIND_BEFORE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            {form.eventDate && (
              <div
                className="flex min-w-0 items-start gap-2.5 rounded-xl border border-info/20 bg-info/10 px-3.5 py-3"
                data-testid="text-remind-preview"
              >
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-info" />
                <p className="min-w-0 break-words text-[13px] leading-relaxed text-muted-foreground">
                  You will be reminded on:{" "}
                  <strong className="font-semibold text-foreground">
                    {formatRemindAt(
                      form.remindBefore === KEEP_REMIND_AT && editingReminder
                        ? editingReminder.remindAt
                        : calcRemindAt(form.eventDate, form.eventTime, form.remindBefore)
                    )}
                  </strong>
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {editingReminder ? "Save Changes" : "Create Reminder"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}

function SectionTitle({
  icon: Icon,
  tone,
  label,
  count,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  count: number;
}) {
  return (
    <h2 className="mb-3 flex items-center gap-2.5 text-[15px] font-bold">
      <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl", tone)}>
        <Icon className="h-4 w-4" />
      </span>
      {label}
      <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
        {count}
      </span>
    </h2>
  );
}

interface ReminderCardProps {
  reminder: Reminder;
  onEdit: (r: Reminder) => void;
  onDelete: (id: string) => void;
  formatRemindAt: (iso: string) => string;
  formatEventDate: (date: string, time?: string) => string;
  muted?: boolean;
}

function ReminderCard({
  reminder,
  onEdit,
  onDelete,
  formatRemindAt,
  formatEventDate,
  muted = false,
}: ReminderCardProps) {
  const isPending = reminder.status === "pending";

  return (
    <div
      className={cn("min-w-0 rounded-2xl border bg-card p-3.5 shadow-sm sm:p-4", muted && "opacity-70")}
      data-testid={`reminder-item-${reminder.id}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            isPending ? "bg-warning/15 text-warning" : "bg-muted text-muted-foreground"
          )}
        >
          {isPending ? <Bell className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <p className="min-w-0 break-words text-[15px] font-semibold leading-snug">{reminder.title}</p>
            <Badge variant={isPending ? "warning" : "secondary"}>{isPending ? "Pending" : "Dismissed"}</Badge>
          </div>

          {reminder.description && (
            <p className="mt-1 line-clamp-2 break-words text-[13px] text-muted-foreground">
              {reminder.description}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Edit reminder"
            onClick={() => onEdit(reminder)}
            data-testid={`button-edit-reminder-${reminder.id}`}
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Delete reminder"
            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            onClick={() => onDelete(reminder.id)}
            data-testid={`button-delete-reminder-${reminder.id}`}
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      <div className="mt-3 flex min-w-0 flex-col gap-1.5 rounded-xl bg-muted/50 px-3 py-2.5 sm:flex-row sm:flex-wrap sm:gap-x-5">
        <span className="flex min-w-0 items-start gap-1.5 text-xs text-muted-foreground">
          <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 break-words">
            Event: {formatEventDate(reminder.eventDate, reminder.eventTime)}
          </span>
        </span>
        <span className="flex min-w-0 items-start gap-1.5 text-xs text-muted-foreground">
          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 break-words">Remind: {formatRemindAt(reminder.remindAt)}</span>
        </span>
      </div>
    </div>
  );
}
