"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Bell, CalendarClock, Clock, ChevronRight, ChevronLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import type { Reminder } from "@shared/schema";

export function ReminderPopup() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [hasShown, setHasShown] = useState(false);

  const { data: pending = [], isSuccess } = useQuery({
    queryKey: ["/api/reminders/pending"],
    queryFn: () => api.get<Reminder[]>("/reminders/pending"),
    enabled: isAuthenticated,
    staleTime: 0,
  });

  // Show popup once per session when pending reminders arrive
  useEffect(() => {
    if (isSuccess && pending.length > 0 && !hasShown) {
      setCurrentIndex(0);
      setOpen(true);
      setHasShown(true);
    }
  }, [isSuccess, pending.length, hasShown]);

  const dismissMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/reminders/${id}/dismiss`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reminders"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reminders/pending"] });
    },
  });

  const handleDismissCurrent = () => {
    const current = pending[currentIndex];
    if (current) {
      dismissMutation.mutate(current.id);
    }
    if (pending.length <= 1) {
      setOpen(false);
    } else {
      // Move to next (or stay at last)
      setCurrentIndex((i) => Math.min(i, pending.length - 2));
    }
  };

  const handleDismissAll = () => {
    pending.forEach((r) => dismissMutation.mutate(r.id));
    setOpen(false);
  };

  const formatDate = (date: string, time?: string) => {
    try {
      const d = format(parseISO(date), "EEEE, dd MMM yyyy");
      return time ? `${d} at ${time}` : d;
    } catch {
      return time ? `${date} at ${time}` : date;
    }
  };

  const formatRemindAt = (iso: string) => {
    try {
      return format(parseISO(iso), "dd MMM yyyy, hh:mm a");
    } catch {
      return iso;
    }
  };

  // Adjust index if pending shrinks after dismissals
  const safeIndex = Math.min(currentIndex, Math.max(0, pending.length - 1));
  const current = pending[safeIndex];

  if (!current) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) setOpen(false); }}>
      <DialogContent
        className="sm:max-w-md"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="mb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-warning/15 text-warning">
              <Bell className="h-5 w-5 animate-[bell_0.5s_ease-in-out_2]" />
            </span>
            <div className="min-w-0">
              <DialogTitle>Reminder</DialogTitle>
              {pending.length > 1 && (
                <p className="text-xs font-medium text-muted-foreground">
                  {safeIndex + 1} of {pending.length} pending
                </p>
              )}
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Reminder card */}
          <div className="min-w-0 space-y-3 rounded-2xl border bg-muted/40 p-4">
            <p className="break-words text-base font-bold leading-snug">{current.title}</p>

            {current.description && (
              <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{current.description}</p>
            )}

            <div className="space-y-2 border-t pt-3">
              <div className="flex items-start gap-2.5 text-xs text-muted-foreground">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0">
                  Event:{" "}
                  <strong className="font-semibold text-foreground">
                    {formatDate(current.eventDate, current.eventTime)}
                  </strong>
                </span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-muted-foreground">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <span className="min-w-0">
                  Remind time:{" "}
                  <strong className="font-semibold text-foreground">
                    {formatRemindAt(current.remindAt)}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Navigation for multiple reminders */}
          {pending.length > 1 && (
            <div className="flex items-center justify-between gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={safeIndex === 0}
                onClick={() => setCurrentIndex((i) => i - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <div className="flex items-center gap-1.5">
                {pending.map((r, i) => (
                  <span
                    key={r.id}
                    className={
                      i === safeIndex
                        ? "h-1.5 w-4 rounded-full bg-primary transition-all"
                        : "h-1.5 w-1.5 rounded-full bg-muted-foreground/30 transition-all"
                    }
                  />
                ))}
              </div>
              <Button
                variant="ghost"
                size="sm"
                disabled={safeIndex === pending.length - 1}
                onClick={() => setCurrentIndex((i) => i + 1)}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          {pending.length > 1 && (
            <Button variant="outline" size="lg" onClick={handleDismissAll} className="w-full sm:w-auto">
              <X className="h-4 w-4" />
              Dismiss All
            </Button>
          )}
          <Button size="lg" onClick={handleDismissCurrent} className="w-full sm:w-auto">
            <Bell className="h-4 w-4" />
            Got It
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
