"use client";

import { useEffect, useRef } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { CategoryIcon, catColor, catTint, type CategoryView } from "@/lib/categories";

interface CategoryPickerProps {
  /** Already filtered to the item's type and ordered (most used first). */
  categories: CategoryView[];
  value?: string;
  onChange: (id: string | undefined) => void;
  onCreate?: () => void;
}

/** One-row, swipeable chip picker. Tapping the selected chip clears it. */
export function CategoryPicker({ categories, value, onChange, onCreate }: CategoryPickerProps) {
  const rowRef = useRef<HTMLDivElement>(null);

  // Keep the selected chip visible (e.g. after auto-fill or when editing)
  useEffect(() => {
    if (!value || !rowRef.current) return;
    const el = rowRef.current.querySelector<HTMLElement>(`[data-cat="${value}"]`);
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [value]);

  return (
    <div
      ref={rowRef}
      role="radiogroup"
      aria-label="Category"
      className="no-scrollbar mask-fade-x -mx-3 flex gap-1.5 overflow-x-auto px-3 py-0.5 sm:-mx-3.5 sm:px-3.5"
    >
      {categories.map((c) => {
        const active = c.id === value;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={active}
            data-cat={c.id}
            onClick={() => onChange(active ? undefined : c.id)}
            className={cn(
              "flex h-9 shrink-0 items-center gap-1.5 rounded-full border bg-card pl-1 pr-3 text-xs font-semibold transition-all active:scale-95",
              active ? "border-transparent text-foreground" : "text-muted-foreground"
            )}
            style={active ? { backgroundColor: catTint(c.color, 20), boxShadow: `inset 0 0 0 1.5px ${catColor(c.color)}` } : undefined}
          >
            <CategoryIcon category={c} size="sm" className="rounded-full" />
            <span className="max-w-[9rem] truncate">{c.name}</span>
          </button>
        );
      })}
      {onCreate && (
        <button
          type="button"
          onClick={onCreate}
          className="flex h-9 shrink-0 items-center gap-1 rounded-full border border-dashed px-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" />
          New
        </button>
      )}
    </div>
  );
}
