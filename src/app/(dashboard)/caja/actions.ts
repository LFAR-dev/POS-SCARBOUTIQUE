"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const openSessionSchema = z.object({
  initial_cash: z.coerce.number().min(0, "El fondo debe ser mayor o igual a 0"),
  notes: z.string().max(200).optional(),
});

const closeSessionSchema = z.object({
  actual_cash: z.coerce.number().min(0, "El efectivo contado debe ser mayor o igual a 0"),
  notes: z.string().max(300).optional(),
});

export async function openSession(formData: FormData) {
  const parsed = openSessionSchema.safeParse({
    initial_cash: formData.get("initial_cash"),
    notes: formData.get("notes") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const { data: existing } = await supabase
    .from("cash_sessions")
    .select("id")
    .eq("status", "open")
    .maybeSingle();

  if (existing) {
    return { error: "Ya tienes una jornada abierta. Ciérrala antes de abrir otra." };
  }

  const { error } = await supabase.from("cash_sessions").insert({
    user_id: user.id,
    initial_cash: parsed.data.initial_cash,
    notes: parsed.data.notes ?? null,
    status: "open",
  });

  if (error) return { error: error.message };
  revalidatePath("/caja");
  return { success: true };
}

export async function closeSession(sessionId: string, formData: FormData) {
  const parsed = closeSessionSchema.safeParse({
    actual_cash: formData.get("actual_cash"),
    notes: formData.get("notes") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const { data: session } = await supabase
    .from("cash_sessions")
    .select("initial_cash, status")
    .eq("id", sessionId)
    .single();

  if (!session) return { error: "Jornada no encontrada" };
  if (session.status !== "open") return { error: "La jornada ya está cerrada" };

  const { data: sales } = await supabase
    .from("sales")
    .select("id")
    .eq("cash_session_id", sessionId)
    .eq("status", "completed");

  const saleIds = sales?.map((s) => s.id) ?? [];

  const { data: payments } = saleIds.length
    ? await supabase
        .from("payments")
        .select("amount, method")
        .in("sale_id", saleIds)
    : { data: [] as { amount: number; method: string }[] };

  const cashFromSales = (payments ?? [])
    .filter((p) => p.method === "cash")
    .reduce((s, p) => s + Number(p.amount), 0);

  const expected = Number(session.initial_cash) + cashFromSales;
  const difference = parsed.data.actual_cash - expected;

  const { error } = await supabase
    .from("cash_sessions")
    .update({
      closed_at: new Date().toISOString(),
      expected_cash: expected,
      actual_cash: parsed.data.actual_cash,
      difference,
      status: "closed",
      notes: parsed.data.notes ?? null,
    })
    .eq("id", sessionId);

  if (error) return { error: error.message };

  revalidatePath("/caja");
  revalidatePath("/pos");
  return {
    success: true,
    summary: {
      initial_cash: Number(session.initial_cash),
      cash_from_sales: cashFromSales,
      expected,
      actual: parsed.data.actual_cash,
      difference,
    },
  };
}
