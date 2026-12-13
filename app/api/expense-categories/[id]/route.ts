import { NextResponse } from "next/server";
import { requireAuth } from "@/server/auth";
import { storage } from "@/server/storage";
import { updateExpenseCategorySchema } from "@shared/schema";

export const dynamic = "force-dynamic";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;

  try {
    const { id } = await params;
    const category = await storage.getExpenseCategory(id);
    if (!category || category.userId !== auth.userId) {
      return NextResponse.json({ message: "Category not found" }, { status: 404 });
    }

    const body = (await req.json().catch(() => ({}))) ?? {};
    const result = updateExpenseCategorySchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ message: result.error.issues[0].message }, { status: 400 });
    }

    const updated = await storage.updateExpenseCategory(id, result.data);
    return NextResponse.json(updated);
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json({ message: "A category with this name already exists" }, { status: 409 });
    }
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

// DELETE /api/expense-categories/:id?reassignTo=<categoryId>
// Items tagged with the category move to reassignTo, or become uncategorized.
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;

  try {
    const { id } = await params;
    const reassignTo = new URL(req.url).searchParams.get("reassignTo") || undefined;
    await storage.deleteExpenseCategory(auth.userId, id, reassignTo);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "Category not found") {
      return NextResponse.json({ message }, { status: 404 });
    }
    if (["Keep at least one category of each type", "Pick a different category", "Invalid target category"].includes(message)) {
      return NextResponse.json({ message }, { status: 400 });
    }
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
