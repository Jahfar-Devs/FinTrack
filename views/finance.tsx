"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, TrendingUp, TrendingDown, ArrowLeftRight, Trash2, Edit2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatCard } from "@/components/StatCard";
import { EmptyState, InlineEmpty } from "@/components/EmptyState";
import { PageLoader, LoadingSpinner } from "@/components/LoadingSpinner";
import { PageContainer, PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { SegmentedControl } from "@/components/SegmentedControl";
import { FormField } from "@/components/FormField";
import { Fab } from "@/components/Fab";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { getInitials } from "@/lib/nav";
import { cn } from "@/lib/utils";
import type { Finance } from "@shared/schema";

const financeFormSchema = z.object({
  type: z.enum(["debit", "credit"]),
  person: z.string().min(1, "Person name is required"),
  amount: z.number().min(0, "Amount must be positive"),
});

type FinanceFormData = z.infer<typeof financeFormSchema>;

type EntryType = "debit" | "credit";

interface EntryListProps {
  type: EntryType;
  entries: { person: string; amount: number }[];
  total: number;
  onEdit: (type: EntryType, index: number, entry: { person: string; amount: number }) => void;
  onDelete: (type: EntryType, index: number) => void;
}

const listConfig = {
  debit: {
    title: "Debit (You Owe)",
    description: "Money you need to pay back",
    icon: TrendingDown,
    iconTone: "bg-destructive/10 text-destructive",
    avatar: "bg-destructive/10 text-destructive",
    amount: "text-destructive",
    totalLabel: "Total Debit",
    empty: "No debit entries. You don't owe anyone!",
  },
  credit: {
    title: "Credit (Owed to You)",
    description: "Money you need to collect",
    icon: TrendingUp,
    iconTone: "bg-success/10 text-success",
    avatar: "bg-success/10 text-success",
    amount: "text-success",
    totalLabel: "Total Credit",
    empty: "No credit entries. No one owes you money!",
  },
} as const;

function EntryList({ type, entries, total, onEdit, onDelete }: EntryListProps) {
  const cfg = listConfig[type];

  return (
    <SectionCard title={cfg.title} description={cfg.description} icon={cfg.icon} iconTone={cfg.iconTone}>
      {!entries.length ? (
        <InlineEmpty>{cfg.empty}</InlineEmpty>
      ) : (
        <div className="overflow-hidden rounded-2xl border">
          <ul className="divide-y">
            {entries.map((entry, index) => (
              <li
                key={index}
                className="flex min-w-0 items-center gap-3 px-3.5 py-3"
                data-testid={`${type}-entry-${index}`}
              >
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold",
                    cfg.avatar
                  )}
                  aria-hidden
                >
                  {getInitials(entry.person)}
                </span>
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">{entry.person}</p>
                <span className={cn("num shrink-0 text-sm font-bold sm:text-[15px]", cfg.amount)}>
                  {formatCurrency(entry.amount)}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${entry.person}`}
                    onClick={() => onEdit(type, index, entry)}
                    data-testid={`button-edit-${type}-${index}`}
                  >
                    <Edit2 />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Delete ${entry.person}`}
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => onDelete(type, index)}
                    data-testid={`button-delete-${type}-${index}`}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex min-w-0 items-center justify-between gap-3 border-t bg-muted/50 px-3.5 py-3">
            <span className="text-[13px] font-semibold text-muted-foreground">{cfg.totalLabel}</span>
            <span className={cn("num shrink-0 text-[15px] font-extrabold", cfg.amount)}>{formatCurrency(total)}</span>
          </div>
        </div>
      )}
    </SectionCard>
  );
}

export default function FinancePage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<{ type: "debit" | "credit"; index: number } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; type: "debit" | "credit" | null; index: number | null }>({ open: false, type: null, index: null });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: finance, isLoading } = useQuery({
    queryKey: ["/api/finance"],
    queryFn: () => api.get<Finance>("/finance"),
  });

  const form = useForm<FinanceFormData>({
    resolver: zodResolver(financeFormSchema),
    defaultValues: { type: "debit", person: "", amount: 0 },
  });

  const addEntryMutation = useMutation({
    mutationFn: (data: FinanceFormData) => api.post<Finance>("/finance/entry", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Entry added", description: "Finance entry has been recorded." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to add entry",
        variant: "destructive",
      });
    },
  });

  const updateEntryMutation = useMutation({
    mutationFn: (data: FinanceFormData & { index: number }) =>
      api.put<Finance>(`/finance/entry/${data.type}/${data.index}`, { person: data.person, amount: data.amount }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Entry updated", description: "Finance entry has been updated." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update entry",
        variant: "destructive",
      });
    },
  });

  const deleteEntryMutation = useMutation({
    mutationFn: ({ type, index }: { type: "debit" | "credit"; index: number }) =>
      api.delete(`/finance/entry/${type}/${index}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/finance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Entry deleted", description: "The entry has been removed." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete entry",
        variant: "destructive",
      });
    },
  });

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingEntry(null);
    form.reset({ type: "debit", person: "", amount: 0 });
  };

  const handleEdit = (type: "debit" | "credit", index: number, entry: { person: string; amount: number }) => {
    setEditingEntry({ type, index });
    form.reset({ type, person: entry.person, amount: entry.amount });
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: FinanceFormData) => {
    if (editingEntry) {
      updateEntryMutation.mutate({ ...data, index: editingEntry.index });
    } else {
      addEntryMutation.mutate(data);
    }
  };

  if (isLoading) {
    return <PageLoader />;
  }

  const hasData = finance && (finance.debitList.length > 0 || finance.creditList.length > 0);
  const netBalance = (finance?.totalCredit || 0) - (finance?.totalDebit || 0);
  const isPending = addEntryMutation.isPending || updateEntryMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="Finance Management"
        description="Track money you owe and money owed to you"
        icon={ArrowLeftRight}
        iconTone="bg-info/10 text-info"
        data-testid="text-finance-title"
        actions={
          <Button className="hidden md:inline-flex" onClick={() => setIsDialogOpen(true)} data-testid="button-add-entry">
            <Plus className="h-4 w-4" />
            Add Entry
          </Button>
        }
      />
      <Fab onClick={() => setIsDialogOpen(true)} label="Add entry" data-testid="fab-add-entry" />

      <Dialog open={isDialogOpen} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingEntry ? "Edit Finance Entry" : "Add Finance Entry"}</DialogTitle>
            <DialogDescription>
              {editingEntry ? "Update the entry details" : "Record a debit (money you owe) or credit (money owed to you)"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField label="Type">
              <div data-testid="select-entry-type">
                <SegmentedControl<EntryType>
                  aria-label="Entry type"
                  value={form.watch("type")}
                  onChange={(value) => form.setValue("type", value)}
                  options={[
                    {
                      value: "debit",
                      label: "You owe",
                      icon: TrendingDown,
                      activeClassName: "bg-destructive text-destructive-foreground shadow-sm",
                    },
                    {
                      value: "credit",
                      label: "Owed to you",
                      icon: TrendingUp,
                      activeClassName: "bg-success text-success-foreground shadow-sm",
                    },
                  ]}
                />
              </div>
            </FormField>
            <FormField label="Person Name" htmlFor="person" error={form.formState.errors.person?.message}>
              <Input
                id="person"
                placeholder="Enter person's name"
                {...form.register("person")}
                data-testid="input-person"
              />
            </FormField>
            <FormField label="Amount" htmlFor="amount" error={form.formState.errors.amount?.message}>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
                  ₹
                </span>
                <Input
                  id="amount"
                  type="number"
                  placeholder="Enter amount"
                  className="pl-8"
                  {...form.register("amount", { valueAsNumber: true })}
                  data-testid="input-amount"
                />
              </div>
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} data-testid="button-submit-entry">
                {isPending ? (
                  <LoadingSpinner size="sm" />
                ) : editingEntry ? (
                  "Update Entry"
                ) : (
                  "Add Entry"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard
          title="Total Credit"
          value={formatCurrency(finance?.totalCredit || 0)}
          icon={TrendingUp}
          tone="success"
          description="Money to receive"
        />
        <StatCard
          title="Total Debit"
          value={formatCurrency(finance?.totalDebit || 0)}
          icon={TrendingDown}
          tone="danger"
          description="Money to pay"
        />
        <StatCard
          title="Net Balance"
          value={formatCurrency(netBalance)}
          icon={ArrowLeftRight}
          tone={netBalance >= 0 ? "success" : "danger"}
          emphasize
          description={netBalance >= 0 ? "You're ahead" : "You owe more"}
          className="col-span-2 sm:col-span-1"
        />
      </div>

      {!hasData ? (
        <Card>
          <EmptyState
            icon={ArrowLeftRight}
            title="No entries yet"
            description="Start tracking money you owe and money owed to you."
            actionLabel="Add First Entry"
            onAction={() => setIsDialogOpen(true)}
          />
        </Card>
      ) : (
        <div className="grid min-w-0 gap-4 sm:gap-5 lg:grid-cols-2 lg:items-start">
          <EntryList
            type="debit"
            entries={finance?.debitList ?? []}
            total={finance?.totalDebit ?? 0}
            onEdit={handleEdit}
            onDelete={(type, index) => setDeleteConfirm({ open: true, type, index })}
          />
          <EntryList
            type="credit"
            entries={finance?.creditList ?? []}
            total={finance?.totalCredit ?? 0}
            onEdit={handleEdit}
            onDelete={(type, index) => setDeleteConfirm({ open: true, type, index })}
          />
        </div>
      )}

      <ConfirmationModal
        open={deleteConfirm.open}
        onOpenChange={(open) => setDeleteConfirm({ open, type: open ? deleteConfirm.type : null, index: open ? deleteConfirm.index : null })}
        onConfirm={() => deleteConfirm.type !== null && deleteConfirm.index !== null && deleteEntryMutation.mutate({ type: deleteConfirm.type, index: deleteConfirm.index })}
        variant="delete"
        title="Delete Entry"
        description="Are you sure you want to delete this finance entry? This action cannot be undone."
        isLoading={deleteEntryMutation.isPending}
      />
    </PageContainer>
  );
}
