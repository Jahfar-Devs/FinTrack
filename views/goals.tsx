"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Target, Trash2, CheckCircle2, Circle, Edit2, Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, InlineEmpty } from "@/components/EmptyState";
import { PageLoader, LoadingSpinner } from "@/components/LoadingSpinner";
import { PageContainer, PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { FormField } from "@/components/FormField";
import { Fab } from "@/components/Fab";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Goal } from "@shared/schema";

const goalFormSchema = z.object({
  goalName: z.string().min(1, "Goal name is required"),
});

type GoalFormData = z.infer<typeof goalFormSchema>;

interface GoalRowProps {
  goal: Goal;
  completed: boolean;
  onToggle: (goal: Goal) => void;
  onEdit: (goal: Goal) => void;
  onDelete: (id: string) => void;
}

function GoalRow({ goal, completed, onToggle, onEdit, onDelete }: GoalRowProps) {
  return (
    <li
      className={cn("flex min-w-0 items-center gap-1.5 py-1.5 pl-1.5 pr-2", completed && "bg-muted/30")}
      data-testid={`goal-item-${goal.id}`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={completed}
        aria-label={completed ? `Mark "${goal.goalName}" as pending` : `Mark "${goal.goalName}" as completed`}
        onClick={() => onToggle(goal)}
        className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        data-testid={`switch-goal-${goal.id}`}
      >
        <span
          className={cn(
            "flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all duration-200 group-active:scale-90",
            completed
              ? "border-success bg-success text-success-foreground"
              : "border-muted-foreground/40 bg-card group-hover:border-primary"
          )}
        >
          <Check className={cn("h-3.5 w-3.5 transition-opacity", completed ? "opacity-100" : "opacity-0")} strokeWidth={3} />
        </span>
      </button>
      <span
        className={cn(
          "min-w-0 flex-1 break-words px-1 text-sm font-medium",
          completed && "text-muted-foreground line-through"
        )}
      >
        {goal.goalName}
      </span>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Edit goal ${goal.goalName}`}
          onClick={() => onEdit(goal)}
          data-testid={`button-edit-goal-${goal.id}`}
        >
          <Edit2 />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Delete goal ${goal.goalName}`}
          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={() => onDelete(goal.id)}
          data-testid={`button-delete-goal-${goal.id}`}
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}

export default function GoalsPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: goals, isLoading } = useQuery({
    queryKey: ["/api/goals"],
    queryFn: () => api.get<Goal[]>("/goals"),
  });

  const form = useForm<GoalFormData>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: { goalName: "" },
  });

  const createMutation = useMutation({
    mutationFn: (data: GoalFormData) => api.post<Goal>("/goals", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Goal added", description: "Your goal has been created." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create goal",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: GoalFormData) =>
      api.patch<Goal>(`/goals/${selectedGoal?.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Goal updated", description: "Your goal has been updated." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update goal",
        variant: "destructive",
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "pending" | "completed" }) =>
      api.patch<Goal>(`/goals/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update goal",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/goals/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Goal deleted", description: "The goal has been removed." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete goal",
        variant: "destructive",
      });
    },
  });

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedGoal(null);
    form.reset({ goalName: "" });
  };

  const handleEdit = (goal: Goal) => {
    setSelectedGoal(goal);
    form.reset({ goalName: goal.goalName });
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: GoalFormData) => {
    if (selectedGoal) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const handleToggle = (goal: Goal) => {
    const newStatus = goal.status === "pending" ? "completed" : "pending";
    toggleMutation.mutate({ id: goal.id, status: newStatus });
  };

  if (isLoading) {
    return <PageLoader />;
  }

  const pendingGoals = goals?.filter((g) => g.status === "pending") || [];
  const completedGoals = goals?.filter((g) => g.status === "completed") || [];
  const totalGoals = pendingGoals.length + completedGoals.length;
  const progressPct = totalGoals > 0 ? Math.round((completedGoals.length / totalGoals) * 100) : 0;
  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="Monthly Goals"
        description="Set and track your monthly goals"
        icon={Target}
        iconTone="bg-destructive/10 text-destructive"
        data-testid="text-goals-title"
        actions={
          <Button className="hidden md:inline-flex" onClick={() => setIsDialogOpen(true)} data-testid="button-add-goal">
            <Plus className="h-4 w-4" />
            Add Goal
          </Button>
        }
      />
      <Fab onClick={() => setIsDialogOpen(true)} label="Add goal" data-testid="fab-add-goal" />

      <Dialog open={isDialogOpen} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedGoal ? "Edit Goal" : "Add New Goal"}</DialogTitle>
            <DialogDescription>
              {selectedGoal ? "Update your goal name" : "Create a new goal to track this month"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField label="Goal Name" htmlFor="goalName" error={form.formState.errors.goalName?.message}>
              <Input
                id="goalName"
                placeholder="e.g., Save 5000 rupees"
                {...form.register("goalName")}
                data-testid="input-goal-name"
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} data-testid="button-submit-goal">
                {isPending ? (
                  <LoadingSpinner size="sm" />
                ) : selectedGoal ? (
                  "Update Goal"
                ) : (
                  "Add Goal"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Progress summary */}
      <Card className="p-4 sm:p-5">
        <div className="flex min-w-0 items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted-foreground sm:text-[13px]">This month&apos;s progress</p>
            <p className="num mt-1 truncate text-2xl font-extrabold leading-none tracking-tight sm:text-3xl">
              {completedGoals.length}
              <span className="text-lg font-bold text-muted-foreground sm:text-xl"> / {totalGoals}</span>
            </p>
          </div>
          <span className="num shrink-0 rounded-full bg-success/10 px-3 py-1 text-sm font-bold text-success">
            {progressPct}%
          </span>
        </div>
        <Progress value={progressPct} className="mt-4 h-2.5" indicatorClassName="bg-success" />
        <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground sm:text-[13px]">
          <span className="flex items-center gap-1.5">
            <Circle className="h-3.5 w-3.5 text-warning" />
            Pending ({pendingGoals.length})
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" />
            Completed ({completedGoals.length})
          </span>
        </div>
      </Card>

      {!goals || goals.length === 0 ? (
        <Card>
          <EmptyState
            icon={Target}
            title="No goals yet"
            description="Start setting monthly goals to track your progress and achievements."
            actionLabel="Add First Goal"
            onAction={() => setIsDialogOpen(true)}
          />
        </Card>
      ) : (
        <div className="grid min-w-0 gap-4 sm:gap-5 lg:grid-cols-2 lg:items-start">
          <SectionCard
            title="Pending Goals"
            description="Goals you're working on"
            icon={Circle}
            iconTone="bg-warning/15 text-warning"
          >
            {pendingGoals.length === 0 ? (
              <InlineEmpty>No pending goals. All caught up!</InlineEmpty>
            ) : (
              <ul className="divide-y overflow-hidden rounded-2xl border">
                {pendingGoals.map((goal) => (
                  <GoalRow
                    key={goal.id}
                    goal={goal}
                    completed={false}
                    onToggle={handleToggle}
                    onEdit={handleEdit}
                    onDelete={(id) => setDeleteConfirm({ open: true, id })}
                  />
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title="Completed Goals"
            description="Goals you've achieved"
            icon={CheckCircle2}
            iconTone="bg-success/10 text-success"
          >
            {completedGoals.length === 0 ? (
              <InlineEmpty>Complete your first goal to see it here!</InlineEmpty>
            ) : (
              <ul className="divide-y overflow-hidden rounded-2xl border">
                {completedGoals.map((goal) => (
                  <GoalRow
                    key={goal.id}
                    goal={goal}
                    completed
                    onToggle={handleToggle}
                    onEdit={handleEdit}
                    onDelete={(id) => setDeleteConfirm({ open: true, id })}
                  />
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      )}

      <ConfirmationModal
        open={deleteConfirm.open}
        onOpenChange={(open) => setDeleteConfirm({ open, id: open ? deleteConfirm.id : null })}
        onConfirm={() => deleteConfirm.id && deleteMutation.mutate(deleteConfirm.id)}
        variant="delete"
        title="Delete Goal"
        description="Are you sure you want to delete this goal? This action cannot be undone."
        isLoading={deleteMutation.isPending}
      />
    </PageContainer>
  );
}
