"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, BookOpen, Trash2, Edit2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/EmptyState";
import { PageLoader, LoadingSpinner } from "@/components/LoadingSpinner";
import { PageContainer, PageHeader } from "@/components/PageHeader";
import { FormField } from "@/components/FormField";
import { Fab } from "@/components/Fab";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { PersonalMemory } from "@shared/schema";
import { format, parseISO } from "date-fns";

const memoryFormSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
  title: z.string().optional(),
  description: z.string().min(1, "Description is required"),
});

type MemoryFormData = z.infer<typeof memoryFormSchema>;

export default function MemoriesPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<PersonalMemory | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: memories, isLoading } = useQuery({
    queryKey: ["/api/memories"],
    queryFn: () => api.get<PersonalMemory[]>("/memories"),
  });

  const form = useForm<MemoryFormData>({
    resolver: zodResolver(memoryFormSchema),
    defaultValues: { date: format(new Date(), "yyyy-MM-dd"), title: "", description: "" },
  });

  const createMutation = useMutation({
    mutationFn: (data: MemoryFormData) => api.post<PersonalMemory>("/memories", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/memories"] });
      toast({ title: "Memory added", description: "Your memory has been saved." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create memory",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: MemoryFormData) =>
      api.put<PersonalMemory>(`/memories/${selectedMemory?.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/memories"] });
      toast({ title: "Memory updated", description: "Your memory has been updated." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update memory",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/memories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/memories"] });
      toast({ title: "Memory deleted", description: "The memory has been removed." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete memory",
        variant: "destructive",
      });
    },
  });

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedMemory(null);
    form.reset({ date: format(new Date(), "yyyy-MM-dd"), title: "", description: "" });
  };

  const handleEdit = (memory: PersonalMemory) => {
    setSelectedMemory(memory);
    form.reset({
      date: memory.date,
      title: memory.title || "",
      description: memory.description,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: MemoryFormData) => {
    if (selectedMemory) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  if (isLoading) {
    return <PageLoader />;
  }

  // Group memories by date
  const groupedMemories = memories?.reduce((acc, memory) => {
    const date = memory.date;
    if (!acc[date]) {
      acc[date] = [];
    }
    acc[date].push(memory);
    return acc;
  }, {} as Record<string, PersonalMemory[]>) || {};

  const sortedDates = Object.keys(groupedMemories).sort((a, b) => {
    return new Date(b).getTime() - new Date(a).getTime();
  });

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="Memories"
        description="Record meaningful moments and experiences"
        icon={BookOpen}
        iconTone="bg-violet/10 text-violet"
        data-testid="text-memories-title"
        actions={
          <Button className="hidden md:inline-flex" onClick={() => setIsDialogOpen(true)} data-testid="button-add-memory">
            <Plus className="h-4 w-4" />
            Add Memory
          </Button>
        }
      />

      {!memories || memories.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpen}
            title="No memories yet"
            description="Start recording meaningful moments and experiences to cherish later."
            actionLabel="Add First Memory"
            onAction={() => setIsDialogOpen(true)}
          />
        </Card>
      ) : (
        <div className="min-w-0" data-testid="memories-timeline">
          {sortedDates.map((date) => {
            const d = parseISO(date);
            return (
              <section
                key={date}
                className="group min-w-0 pb-7 last:pb-0 md:grid md:grid-cols-[6.5rem_minmax(0,1fr)] md:gap-x-6 md:pb-0"
                data-testid={`memory-group-${date}`}
              >
                {/* Date heading: small row above the cards on phones, left rail from md */}
                <div className="mb-3 flex min-w-0 items-center gap-3 md:mb-0 md:flex-col md:items-start md:gap-1.5 md:pt-0.5">
                  <span className="num flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet/10 text-xl font-extrabold leading-none text-violet md:h-auto md:w-auto md:justify-start md:bg-transparent md:text-[40px] md:tracking-tight">
                    {format(d, "d")}
                  </span>
                  <div className="min-w-0 leading-tight">
                    <p className="text-sm font-bold">{format(d, "MMM yyyy")}</p>
                    <p className="mt-0.5 text-xs font-medium text-muted-foreground">{format(d, "EEEE")}</p>
                  </div>
                </div>

                {/* Cards, joined to the rail by a vertical line from md */}
                <div className="relative min-w-0 space-y-3 md:border-l md:pb-7 md:pl-6 md:group-last:pb-0">
                  <span
                    aria-hidden
                    className="absolute -left-[5px] top-[18px] hidden h-2.5 w-2.5 rounded-full bg-violet ring-4 ring-background md:block"
                  />
                  {groupedMemories[date].map((memory) => (
                    <article
                      key={memory.id}
                      className="min-w-0 rounded-2xl border bg-card p-3.5 shadow-sm sm:p-4"
                      data-testid={`memory-item-${memory.id}`}
                    >
                      <div className="flex min-w-0 items-start gap-2">
                        <div className="min-w-0 flex-1">
                          {memory.title && (
                            <h3 className="break-words text-[15px] font-bold leading-snug">{memory.title}</h3>
                          )}
                          <p
                            className={`whitespace-pre-wrap break-words text-sm leading-relaxed ${
                              memory.title ? "mt-1 text-muted-foreground" : ""
                            }`}
                          >
                            {memory.description}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Edit memory"
                            onClick={() => handleEdit(memory)}
                            data-testid={`button-edit-memory-${memory.id}`}
                          >
                            <Edit2 />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Delete memory"
                            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setDeleteConfirm({ open: true, id: memory.id })}
                            data-testid={`button-delete-memory-${memory.id}`}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <Fab onClick={() => setIsDialogOpen(true)} label="Add memory" data-testid="fab-add-memory" />

      <Dialog open={isDialogOpen} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedMemory ? "Edit Memory" : "Add New Memory"}</DialogTitle>
            <DialogDescription>
              {selectedMemory ? "Update your memory details" : "Record a meaningful moment"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField label="Date" htmlFor="date" error={form.formState.errors.date?.message}>
              <Input id="date" type="date" {...form.register("date")} />
            </FormField>
            <FormField label="Title" htmlFor="title" optional error={form.formState.errors.title?.message}>
              <Input
                id="title"
                placeholder="e.g., First day of the year"
                {...form.register("title")}
              />
            </FormField>
            <FormField label="Description" htmlFor="description" error={form.formState.errors.description?.message}>
              <Textarea
                id="description"
                placeholder="Describe your memory..."
                rows={4}
                {...form.register("description")}
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <LoadingSpinner size="sm" />
                ) : selectedMemory ? (
                  "Update Memory"
                ) : (
                  "Add Memory"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationModal
        open={deleteConfirm.open}
        onOpenChange={(open) => setDeleteConfirm({ open, id: open ? deleteConfirm.id : null })}
        onConfirm={() => deleteConfirm.id && deleteMutation.mutate(deleteConfirm.id)}
        variant="delete"
        title="Delete Memory"
        description="Are you sure you want to delete this memory? This action cannot be undone."
        isLoading={deleteMutation.isPending}
      />
    </PageContainer>
  );
}
