import { NextResponse } from "next/server";
import { requireAuth } from "@/server/auth";
import { storage } from "@/server/storage";
import { insertExpenseCategorySchema } from "@shared/schema";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;

  try {
    const categories = await storage.getExpenseCategories(auth.userId);
    return NextResponse.json(categories);
  } catch (error) {
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAuth(req);
  if (auth.error) return auth.error;

  try {
    const body = (await req.json().catch(() => ({}))) ?? {};
    const result = insertExpenseCategorySchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ message: result.error.issues[0].message }, { status: 400 });
    }

    const category = await storage.createExpenseCategory(auth.userId, result.data);
    return NextResponse.json(category);
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json({ message: "A category with this name already exists" }, { status: 409 });
    }
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
