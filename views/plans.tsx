"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { parseISO } from "date-fns";
import { Plus, Calendar, Trash2, CheckCircle, XCircle, Edit2, CalendarDays } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { PageLoader, LoadingSpinner } from "@/components/LoadingSpinner";
import { PageContainer, PageHeader } from "@/components/PageHeader";
import { FormField } from "@/components/FormField";
import { Fab } from "@/components/Fab";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { Plan } from "@shared/schema";

const planFormSchema = z.object({
  planDescription: z.string().min(1, "Description is required"),
  date: z.string().optional(),
});

type PlanFormData = z.infer<typeof planFormSchema>;

export default function PlansPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: plans, isLoading } = useQuery({
    queryKey: ["/api/plans"],
    queryFn: () => api.get<Plan[]>("/plans"),
  });

  const form = useForm<PlanFormData>({
    resolver: zodResolver(planFormSchema),
    defaultValues: { planDescription: "", date: "" },
  });

  const createMutation = useMutation({
    mutationFn: (data: PlanFormData) => api.post<Plan>("/plans", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/plans"] });
      toast({ title: "Plan added", description: "Your plan has been created." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create plan",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: PlanFormData) =>
      api.put<Plan>(`/plans/${selectedPlan?.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/plans"] });
      toast({ title: "Plan updated", description: "Your plan has been updated." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update plan",
        variant: "destructive",
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "worked" | "not_worked" }) =>
      api.patch<Plan>(`/plans/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/plans"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update plan",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/plans/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/plans"] });
      toast({ title: "Plan deleted", description: "The plan has been removed." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete plan",
        variant: "destructive",
      });
    },
  });

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedPlan(null);
    form.reset({ planDescription: "", date: "" });
  };

  const handleEdit = (plan: Plan) => {
    setSelectedPlan(plan);
    form.reset({ planDescription: plan.planDescription, date: plan.date || "" });
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: PlanFormData) => {
    if (selectedPlan) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const handleToggleStatus = (plan: Plan) => {
    const newStatus = plan.status === "worked" ? "not_worked" : "worked";
    toggleMutation.mutate({ id: plan.id, status: newStatus });
  };

  if (isLoading) {
    return <PageLoader />;
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="Plans"
        description="Plan events, dates, and ideas"
        icon={CalendarDays}
        iconTone="bg-info/10 text-info"
        data-testid="text-plans-title"
        actions={
          <Button className="hidden md:inline-flex" onClick={() => setIsDialogOpen(true)} data-testid="button-add-plan">
            <Plus className="h-4 w-4" />
            Add Plan
          </Button>
        }
      />
      <Fab onClick={() => setIsDialogOpen(true)} label="Add plan" data-testid="fab-add-plan" />

      <Dialog open={isDialogOpen} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedPlan ? "Edit Plan" : "Add New Plan"}</DialogTitle>
            <DialogDescription>
              {selectedPlan ? "Update your plan details" : "Create a new plan or idea to track"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              label="Description"
              htmlFor="planDescription"
              error={form.formState.errors.planDescription?.message}
            >
              <Textarea
                id="planDescription"
                placeholder="Describe your plan or idea..."
                rows={4}
                {...form.register("planDescription")}
                data-testid="input-plan-description"
              />
            </FormField>
            <FormField
              label="Reminder Date"
              htmlFor="date"
              optional
              error={form.formState.errors.date?.message}
            >
              <Input
                id="date"
                type="date"
                {...form.register("date")}
                data-testid="input-plan-date"
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} data-testid="button-submit-plan">
                {isPending ? (
                  <LoadingSpinner size="sm" />
                ) : selectedPlan ? (
                  "Update Plan"
                ) : (
                  "Add Plan"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {!plans || plans.length === 0 ? (
        <Card>
          <EmptyState
            icon={Calendar}
            title="No plans yet"
            description="Start planning your events, dates, and ideas to stay organized."
            actionLabel="Add First Plan"
            onAction={() => setIsDialogOpen(true)}
          />
        </Card>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {plans.map((plan) => {
            const worked = plan.status === "worked";
            return (
              <Card
                key={plan.id}
                className="flex flex-col p-4 transition-shadow hover:shadow-md sm:p-5"
                data-testid={`plan-card-${plan.id}`}
              >
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <StatusBadge status={plan.status} />
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Edit plan"
                      onClick={() => handleEdit(plan)}
                      data-testid={`button-edit-plan-${plan.id}`}
                    >
                      <Edit2 />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Delete plan"
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeleteConfirm({ open: true, id: plan.id })}
                      data-testid={`button-delete-plan-${plan.id}`}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>

                <div className="mt-3 flex min-w-0 flex-1 flex-col gap-3">
                  <p className="flex-1 whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {plan.planDescription}
                  </p>
                  {plan.date && (
                    <span className="inline-flex w-fit max-w-full items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{parseISO(plan.date).toLocaleDateString()}</span>
                    </span>
                  )}
                </div>

                <div className="mt-4 flex min-w-0 items-center justify-between gap-3 border-t pt-3.5">
                  <span className="text-xs text-muted-foreground">Toggle status</span>
                  <Button
                    variant={worked ? "success" : "outline"}
                    size="sm"
                    className="shrink-0"
                    onClick={() => handleToggleStatus(plan)}
                    data-testid={`button-toggle-plan-${plan.id}`}
                  >
                    {worked ? (
                      <>
                        <CheckCircle />
                        Worked
                      </>
                    ) : (
                      <>
                        <XCircle />
                        Not Worked
                      </>
                    )}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmationModal
        open={deleteConfirm.open}
        onOpenChange={(open) => setDeleteConfirm({ open, id: open ? deleteConfirm.id : null })}
        onConfirm={() => deleteConfirm.id && deleteMutation.mutate(deleteConfirm.id)}
        variant="delete"
        title="Delete Plan"
        description="Are you sure you want to delete this plan? This action cannot be undone."
        isLoading={deleteMutation.isPending}
      />
    </PageContainer>
  );
}
