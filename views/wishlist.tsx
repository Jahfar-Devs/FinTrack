"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Heart, Trash2, Edit2, CheckCircle2, Circle, UtensilsCrossed, Plane, Film, MoreHorizontal } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toneChip, type Tone } from "@/components/StatCard";
import { EmptyState, InlineEmpty } from "@/components/EmptyState";
import { PageLoader, LoadingSpinner } from "@/components/LoadingSpinner";
import { PageContainer, PageHeader } from "@/components/PageHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { FormField } from "@/components/FormField";
import { Fab } from "@/components/Fab";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Wishlist } from "@shared/schema";

const wishlistFormSchema = z.object({
  wish: z.string().min(1, "Wish is required"),
  category: z.enum(["Food", "Travel", "Entertainment", "Other"]),
});

type WishlistFormData = z.infer<typeof wishlistFormSchema>;

const categoryIcons = {
  Food: UtensilsCrossed,
  Travel: Plane,
  Entertainment: Film,
  Other: MoreHorizontal,
};

const categoryTones: Record<keyof typeof categoryIcons, Tone> = {
  Food: "warning",
  Travel: "info",
  Entertainment: "violet",
  Other: "neutral",
};

export default function WishlistPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Wishlist | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: wishlist, isLoading } = useQuery({
    queryKey: ["/api/wishlist"],
    queryFn: () => api.get<Wishlist[]>("/wishlist"),
  });

  const form = useForm<WishlistFormData>({
    resolver: zodResolver(wishlistFormSchema),
    defaultValues: { wish: "", category: "Food" },
  });

  const createMutation = useMutation({
    mutationFn: (data: WishlistFormData) => api.post<Wishlist>("/wishlist", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wishlist"] });
      toast({ title: "Wish added", description: "Your wish has been added to the list." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create wish",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: WishlistFormData) =>
      api.put<Wishlist>(`/wishlist/${selectedItem?.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wishlist"] });
      toast({ title: "Wish updated", description: "Your wish has been updated." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update wish",
        variant: "destructive",
      });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "pending" | "completed" }) =>
      api.put<Wishlist>(`/wishlist/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wishlist"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update status",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/wishlist/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wishlist"] });
      toast({ title: "Wish deleted", description: "The wish has been removed." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete wish",
        variant: "destructive",
      });
    },
  });

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedItem(null);
    form.reset({ wish: "", category: "Food" });
  };

  const handleEdit = (item: Wishlist) => {
    setSelectedItem(item);
    form.reset({
      wish: item.wish,
      category: item.category,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: WishlistFormData) => {
    if (selectedItem) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const handleToggleStatus = (item: Wishlist) => {
    const newStatus = item.status === "pending" ? "completed" : "pending";
    toggleStatusMutation.mutate({ id: item.id, status: newStatus });
  };

  if (isLoading) {
    return <PageLoader />;
  }

  // Filter wishlist
  const filteredWishlist = wishlist?.filter((item) => {
    const matchesCategory = categoryFilter === "all" || item.category === categoryFilter;
    const matchesStatus = statusFilter === "all" || item.status === statusFilter;
    return matchesCategory && matchesStatus;
  }) || [];

  const pendingWishlist = wishlist?.filter((item) => item.status === "pending") || [];
  const completedWishlist = wishlist?.filter((item) => item.status === "completed") || [];
  const totalWishes = pendingWishlist.length + completedWishlist.length;
  const fulfilledPct = totalWishes > 0 ? Math.round((completedWishlist.length / totalWishes) * 100) : 0;
  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="Wishlist"
        description="Track experiences to enjoy with loved ones"
        icon={Heart}
        iconTone="bg-destructive/10 text-destructive"
        data-testid="text-wishlist-title"
        actions={
          <Button className="hidden md:inline-flex" onClick={() => setIsDialogOpen(true)} data-testid="button-add-wish">
            <Plus className="h-4 w-4" />
            Add Wish
          </Button>
        }
      />
      <Fab onClick={() => setIsDialogOpen(true)} label="Add wish" data-testid="fab-add-wish" />

      <Dialog open={isDialogOpen} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedItem ? "Edit Wish" : "Add New Wish"}</DialogTitle>
            <DialogDescription>
              {selectedItem ? "Update your wish details" : "Add something you'd like to experience"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField label="Wish" htmlFor="wish" error={form.formState.errors.wish?.message}>
              <Input
                id="wish"
                placeholder="e.g., Try authentic Shawarma"
                {...form.register("wish")}
                data-testid="input-wish"
              />
            </FormField>
            <FormField label="Category" htmlFor="category" error={form.formState.errors.category?.message}>
              <Select
                value={form.watch("category")}
                onValueChange={(value) => form.setValue("category", value as WishlistFormData["category"])}
              >
                <SelectTrigger id="category" data-testid="select-wish-category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Food">Food</SelectItem>
                  <SelectItem value="Travel">Travel</SelectItem>
                  <SelectItem value="Entertainment">Entertainment</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} data-testid="button-submit-wish">
                {isPending ? (
                  <LoadingSpinner size="sm" />
                ) : selectedItem ? (
                  "Update Wish"
                ) : (
                  "Add Wish"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Summary */}
      <Card className="p-3.5 sm:p-4">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold">
            <span className="flex items-center gap-1.5">
              <Circle className="h-4 w-4 shrink-0 text-warning" />
              Pending ({pendingWishlist.length})
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
              Completed ({completedWishlist.length})
            </span>
          </div>
          <span className="num shrink-0 text-xs font-bold text-muted-foreground">{fulfilledPct}%</span>
        </div>
        <Progress value={fulfilledPct} className="mt-2.5 h-1.5" indicatorClassName="bg-success" />
      </Card>

      {/* Filters */}
      <div className="space-y-3">
        <SegmentedControl<string>
          size="sm"
          aria-label="Filter by category"
          className="sm:max-w-md"
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={[
            { value: "all", label: "All" },
            { value: "Food", label: "Food" },
            { value: "Travel", label: "Travel" },
            { value: "Entertainment", label: <span title="Entertainment">Fun</span> },
            { value: "Other", label: "Other" },
          ]}
        />
        <SegmentedControl<string>
          size="sm"
          aria-label="Filter by status"
          className="sm:max-w-md"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "all", label: "All" },
            { value: "pending", label: "Pending" },
            { value: "completed", label: "Completed" },
          ]}
        />
      </div>

      {!wishlist || wishlist.length === 0 ? (
        <Card>
          <EmptyState
            icon={Heart}
            title="No wishes yet"
            description="Start adding experiences you'd like to enjoy with your loved ones."
            actionLabel="Add First Wish"
            onAction={() => setIsDialogOpen(true)}
          />
        </Card>
      ) : filteredWishlist.length === 0 ? (
        <InlineEmpty>No wishes match the selected filters.</InlineEmpty>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {filteredWishlist.map((item) => {
            const Icon = categoryIcons[item.category];
            const isCompleted = item.status === "completed";

            return (
              <Card
                key={item.id}
                className={cn("flex flex-col p-4 transition-shadow hover:shadow-md sm:p-5", isCompleted && "bg-muted/30")}
                data-testid={`wish-card-${item.id}`}
              >
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        toneChip[categoryTones[item.category]]
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    {isCompleted && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Edit wish"
                      onClick={() => handleEdit(item)}
                      data-testid={`button-edit-wish-${item.id}`}
                    >
                      <Edit2 />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Delete wish"
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeleteConfirm({ open: true, id: item.id })}
                      data-testid={`button-delete-wish-${item.id}`}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>

                <p
                  className={cn(
                    "mt-3 flex-1 whitespace-pre-wrap break-words text-sm font-medium leading-relaxed",
                    isCompleted && "text-muted-foreground line-through"
                  )}
                >
                  {item.wish}
                </p>

                <div className="mt-4 flex min-w-0 items-center justify-between gap-3 border-t pt-3.5">
                  <span className="min-w-0 truncate text-xs font-medium text-muted-foreground">{item.category}</span>
                  <Button
                    variant={isCompleted ? "success" : "outline"}
                    size="sm"
                    className="shrink-0"
                    onClick={() => handleToggleStatus(item)}
                    data-testid={`button-toggle-wish-${item.id}`}
                  >
                    {isCompleted ? (
                      <>
                        <CheckCircle2 />
                        Done
                      </>
                    ) : (
                      <>
                        <Circle />
                        Pending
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
        title="Delete Wish"
        description="Are you sure you want to delete this wish? This action cannot be undone."
        isLoading={deleteMutation.isPending}
      />
    </PageContainer>
  );
}
