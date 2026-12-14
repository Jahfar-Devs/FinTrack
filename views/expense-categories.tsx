"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, ChartColumn, Lightbulb, Pencil, Plus, Shapes, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageContainer, PageHeader } from "@/components/PageHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { PageLoader, LoadingSpinner } from "@/components/LoadingSpinner";
import { InlineEmpty } from "@/components/EmptyState";
import { Fab } from "@/components/Fab";
import { CategoryFormDialog } from "@/components/expenses/CategoryFormDialog";
import { CategoryPicker } from "@/components/expenses/CategoryPicker";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cleanMonths } from "@/lib/expense-data";
import { formatCurrency } from "@/lib/format";
import { CATEGORIES_QUERY_KEY, CategoryIcon, useExpenseCategories } from "@/lib/categories";
import type { CategoryType, DailyExpense, ExpenseCategory } from "@shared/schema";

export default function ExpenseCategoriesPage() {
  const [type, setType] = useState<CategoryType>("expense");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseCategory | null>(null);
  const [deleting, setDeleting] = useState<ExpenseCategory | null>(null);
  const [reassignTo, setReassignTo] = useState<string | undefined>();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { ofType, isLoading } = useExpenseCategories();
  const { data: months } = useQuery({
    queryKey: ["/api/expenses/months"],
    queryFn: () => api.get<DailyExpense[]>("/expenses/months"),
  });

  // All-time usage per category
  const usage = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const m of cleanMonths(months)) {
      for (const d of m.days) {
        for (const i of d.items) {
          if (!i.categoryId) continue;
          const u = map.get(i.categoryId) ?? { count: 0, total: 0 };
          u.count += 1;
          u.total += i.amount;
          map.set(i.categoryId, u);
        }
      }
    }
    return map;
  }, [months]);

  const deleteMutation = useMutation({
    mutationFn: ({ id, to }: { id: string; to?: string }) =>
      api.delete(`/expense-categories/${id}${to ? `?reassignTo=${encodeURIComponent(to)}` : ""}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["/api/expenses/months"] });
      queryClient.invalidateQueries({ queryKey: ["/api/expenses/month"] });
      toast({ title: "Category deleted", description: deleting?.name });
      setDeleting(null);
    },
    onError: (error) => {
      toast({
        title: "Couldn't delete category",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      });
    },
  });

  if (isLoading) return <PageLoader />;

  const list = ofType(type);
  const counts = { expense: ofType("expense").length, earning: ofType("earning").length };
  const deletingUsage = deleting ? usage.get(deleting.id) : undefined;
  const isLastOfType = deleting ? ofType(deleting.type).length <= 1 : false;

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Categories"
        description="Organise expenses and income your way"
        icon={Shapes}
        iconTone="bg-violet/10 text-violet"
        data-testid="text-categories-title"
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/expenses">
                <Wallet className="h-4 w-4" />
                Expenses
              </Link>
            </Button>
            <Button variant="soft" asChild>
              <Link href="/insights">
                <ChartColumn className="h-4 w-4" />
                Insights
              </Link>
            </Button>
            <Button onClick={openCreate} className="hidden md:inline-flex" data-testid="button-add-category">
              <Plus className="h-4 w-4" />
              New category
            </Button>
          </>
        }
      />

      <SegmentedControl
        aria-label="Category type"
        value={type}
        onChange={setType}
        options={[
          { value: "expense", label: "Expense", icon: ArrowUpRight, count: counts.expense },
          { value: "earning", label: "Income", icon: ArrowDownLeft, count: counts.earning },
        ]}
      />

      <Card className="overflow-hidden">
        {list.length === 0 ? (
          <div className="p-4">
            <InlineEmpty>No categories yet.</InlineEmpty>
          </div>
        ) : (
          <ul className="divide-y">
            {list.map((c) => {
              const u = usage.get(c.id);
              return (
                <li key={c.id} className="flex min-w-0 items-center gap-1 pr-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(c);
                      setFormOpen(true);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-colors active:bg-accent/70"
                    data-testid={`category-${c.id}`}
                  >
                    <CategoryIcon category={c} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{c.name}</p>
                      <p className="num truncate text-xs text-muted-foreground">
                        {u ? `${u.count} ${u.count === 1 ? "entry" : "entries"} · ${formatCurrency(u.total)}` : "Not used yet"}
                      </p>
                    </div>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      setEditing(c);
                      setFormOpen(true);
                    }}
                    aria-label={`Edit ${c.name}`}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => {
                      setReassignTo(undefined);
                      setDeleting(c);
                    }}
                    aria-label={`Delete ${c.name}`}
                    data-testid={`button-delete-category-${c.id}`}
                  >
                    <Trash2 />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        <button
          type="button"
          onClick={openCreate}
          className="flex h-12 w-full items-center justify-center gap-2 border-t text-sm font-semibold text-primary transition-colors hover:bg-primary/5 active:bg-primary/10"
        >
          <Plus className="h-4 w-4" />
          Add {type === "expense" ? "expense" : "income"} category
        </button>
      </Card>

      <div className="flex items-start gap-3 rounded-2xl border border-dashed bg-muted/30 p-4 text-[13px] text-muted-foreground">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        <p>
          The categories you use most show up first when adding an entry, and a label you've used before (like
          "Petrol") is filed under the same category automatically.
        </p>
      </div>

      <Fab onClick={openCreate} label="Add category" data-testid="fab-add-category" />

      <CategoryFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        category={editing}
        defaultType={type}
      />

      {/* Delete with optional re-filing of existing entries */}
      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete "{deleting?.name}"?</DialogTitle>
            <DialogDescription>
              {isLastOfType
                ? "You need at least one category of each type. Add another one first."
                : deletingUsage
                ? `${deletingUsage.count} ${deletingUsage.count === 1 ? "entry uses" : "entries use"} this category. Move them to another category, or leave them uncategorized.`
                : "No entries use this category."}
            </DialogDescription>
          </DialogHeader>

          {deleting && deletingUsage && !isLastOfType && (
            <div className="mt-4 space-y-2">
              <p className="text-[13px] font-semibold text-foreground/85">
                Move entries to{" "}
                <span className="font-normal text-muted-foreground">{reassignTo ? "" : "(none: uncategorized)"}</span>
              </p>
              <CategoryPicker
                categories={ofType(deleting.type).filter((c) => c.id !== deleting.id)}
                value={reassignTo}
                onChange={setReassignTo}
              />
            </div>
          )}

          <DialogFooter className="mt-5">
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isLastOfType || deleteMutation.isPending}
              onClick={() => deleting && deleteMutation.mutate({ id: deleting.id, to: reassignTo })}
              data-testid="button-confirm-delete-category"
            >
              {deleteMutation.isPending ? <LoadingSpinner size="sm" /> : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
