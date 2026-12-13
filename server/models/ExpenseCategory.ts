import mongoose, { Schema } from "mongoose";
import type { ExpenseCategory } from "@shared/schema";

const expenseCategorySchema = new Schema<ExpenseCategory>(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    type: { type: String, enum: ["expense", "earning"], required: true },
    icon: { type: String, required: true },
    color: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

// One name per type per user, case-insensitive ("Food" == "food").
expenseCategorySchema.index(
  { userId: 1, type: 1, name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } }
);

export const ExpenseCategoryModel =
  (mongoose.models.ExpenseCategory as mongoose.Model<ExpenseCategory>) ||
  mongoose.model<ExpenseCategory>("ExpenseCategory", expenseCategorySchema);
