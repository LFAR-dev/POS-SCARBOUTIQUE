"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const expenseSchema = z.object({
  concept: z.string().min(2, "Describe el gasto").max(120),
  category: z.enum(["rent", "utilities", "supplies", "salary", "maintenance", "other"]),
  amount: z.coerce.number().positive("El monto debe ser mayor a 0"),
  method: z.enum(["cash", "card", "transfer", "other"]),
  date: z.string().min(10, "Fecha requerida"),
  notes: z.string().max(300).optional(),
});

export async function createExpense(formData: FormData) {
  const parsed = expenseSchema.safeParse({
    concept: formData.get("concept"),
    category: formData.get("category"),
    amount: formData.get("amount"),
    method: formData.get("method"),
    date: formData.get("date"),
    notes: formData.get("notes") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const { error } = await supabase.from("expenses").insert({
    concept: parsed.data.concept,
    category: parsed.data.category,
    amount: parsed.data.amount,
    method: parsed.data.method,
    date: parsed.data.date,
    notes: parsed.data.notes ?? null,
    user_id: user.id,
  });

  if (error) return { error: error.message };
  revalidatePath("/reportes");
  return { success: true };
}

export async function deleteExpense(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/reportes");
  return { success: true };
}
