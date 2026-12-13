"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/FormField";
import { SegmentedControl } from "@/components/SegmentedControl";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  CATEGORIES_QUERY_KEY,
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  CATEGORY_ICON_KEYS,
  CategoryIcon,
  catColor,
  catTint,
} from "@/lib/categories";
import type { CategoryType, ExpenseCategory } from "@shared/schema";

interface CategoryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this category; omit to create a new one. */
  category?: ExpenseCategory | null;
  defaultType?: CategoryType;
  onSaved?: (category: ExpenseCategory) => void;
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  category,
  defaultType = "expense",
  onSaved,
}: CategoryFormDialogProps) {
  const isEdit = !!category;
  const [name, setName] = useState("");
  const [type, setType] = useState<CategoryType>(defaultType);
  const [icon, setIcon] = useState("tag");
  const [color, setColor] = useState<string>("blue");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Reset each time the dialog opens
  useEffect(() => {
    if (!open) return;
    setName(category?.name ?? "");
    setType(category?.type ?? defaultType);
    setIcon(category?.icon ?? "tag");
    setColor(category?.color ?? CATEGORY_COLORS[Math.floor(Math.random() * CATEGORY_COLORS.length)]);
  }, [open, category, defaultType]);

  const mutation = useMutation({
    mutationFn: () =>
      isEdit
        ? api.put<ExpenseCategory>(`/expense-categories/${category!.id}`, { name, icon, color })
        : api.post<ExpenseCategory>("/expense-categories", { name, type, icon, color }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY });
      toast({ title: isEdit ? "Category updated" : "Category added", description: saved.name });
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      toast({
        title: "Couldn't save category",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      });
    },
  });

  const trimmed = name.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit category" : "New category"}</DialogTitle>
          <DialogDescription>Pick a name, icon and colour that's easy to spot.</DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmed) mutation.mutate();
          }}
          className="space-y-5"
        >
          {/* Live preview */}
          <div
            className="flex items-center gap-3 rounded-2xl border p-3"
            style={{ backgroundColor: catTint(color, 8) }}
          >
            <CategoryIcon category={{ icon, color }} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold">{trimmed || "Category name"}</p>
              <p className="text-xs text-muted-foreground">{type === "expense" ? "Expense" : "Income"} category</p>
            </div>
          </div>

          {!isEdit && (
            <SegmentedControl
              aria-label="Category type"
              value={type}
              onChange={setType}
              size="sm"
              options={[
                { value: "expense", label: "Expense", icon: ArrowUpRight, activeClassName: "bg-destructive text-destructive-foreground shadow-sm" },
                { value: "earning", label: "Income", icon: ArrowDownLeft, activeClassName: "bg-success text-success-foreground shadow-sm" },
              ]}
            />
          )}

          <FormField label="Name" htmlFor="category-name">
            <Input
              id="category-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              placeholder={type === "expense" ? "e.g. Snacks" : "e.g. Side project"}
              autoComplete="off"
              data-testid="input-category-name"
            />
          </FormField>

          <div className="space-y-2">
            <span className="text-[13px] font-semibold text-foreground/85">Colour</span>
            <div className="grid grid-cols-6 gap-2">
              {CATEGORY_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={c}
                  aria-pressed={color === c}
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-xl transition-transform active:scale-90",
                    color === c && "ring-2 ring-foreground/70 ring-offset-2 ring-offset-card"
                  )}
                  style={{ backgroundColor: catColor(c) }}
                >
                  {color === c && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[13px] font-semibold text-foreground/85">Icon</span>
            <div className="grid max-h-48 grid-cols-7 gap-1.5 overflow-y-auto rounded-2xl border bg-muted/30 p-2 sm:grid-cols-8">
              {CATEGORY_ICON_KEYS.map((key) => {
                const Icon = CATEGORY_ICONS[key];
                const active = icon === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setIcon(key)}
                    aria-label={key}
                    aria-pressed={active}
                    className={cn(
                      "flex aspect-square items-center justify-center rounded-xl transition-all active:scale-90",
                      active ? "shadow-sm" : "text-muted-foreground hover:bg-card"
                    )}
                    style={active ? { backgroundColor: catTint(color, 18), color: catColor(color) } : undefined}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </button>
                );
              })}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!trimmed || mutation.isPending} data-testid="button-save-category">
              {mutation.isPending ? <LoadingSpinner size="sm" /> : isEdit ? "Save changes" : "Add category"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
