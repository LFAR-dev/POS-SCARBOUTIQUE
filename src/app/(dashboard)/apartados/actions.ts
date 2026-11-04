"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type LayawayItem = { variant_id: string; quantity: number };

type CreateLayawayInput = {
  customer_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  items: LayawayItem[];
  deposit_amount: number;
  deposit_method: "cash" | "card" | "transfer" | "other";
  discount: number;
  due_date: string | null;
  notes: string | null;
  idempotency_key: string;
};

export async function createLayaway(input: CreateLayawayInput) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  if (!input.items.length) return { error: "Agrega al menos un producto" };
  if (!input.customer_name.trim()) return { error: "El nombre de la clienta es requerido" };

  const { data: openSession } = await supabase
    .from("cash_sessions")
    .select("id")
    .eq("status", "open")
    .maybeSingle();

  const { data, error } = await supabase.rpc("process_layaway", {
    p_user_id: user.id,
    p_cash_session_id: openSession?.id ?? null,
    p_customer_name: input.customer_name.trim(),
    p_customer_phone: input.customer_phone?.trim() || null,
    p_customer_id: input.customer_id,
    p_items: input.items,
    p_deposit:
      input.deposit_amount > 0
        ? { amount: input.deposit_amount, method: input.deposit_method }
        : null,
    p_discount: input.discount,
    p_due_date: input.due_date,
    p_notes: input.notes,
    p_idempotency_key: input.idempotency_key,
  });

  if (error) return { error: error.message };

  const result = data as {
    success: boolean;
    layaway_id: string;
    folio?: string;
    total?: number;
    deposit?: number;
    balance?: number;
    duplicate?: boolean;
  };

  if (!result.success) return { error: "No se pudo crear el apartado" };

  revalidatePath("/apartados");
  revalidatePath("/productos");
  revalidatePath("/pos");
  revalidatePath("/clientes");

  return {
    success: true,
    layawayId: result.layaway_id,
    folio: result.folio,
    total: result.total,
    deposit: result.deposit,
    balance: result.balance,
  };
}

export async function registerLayawayPayment(
  layawayId: string,
  amount: number,
  method: "cash" | "card" | "transfer" | "other",
  reference: string | null
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const { data, error } = await supabase.rpc("register_layaway_payment", {
    p_layaway_id: layawayId,
    p_amount: amount,
    p_method: method,
    p_user_id: user.id,
    p_reference: reference,
  });

  if (error) return { error: error.message };

  revalidatePath("/apartados");
  revalidatePath("/clientes");
  return { success: true, result: data };
}

export async function cancelLayaway(layawayId: string, reason: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const { error } = await supabase.rpc("cancel_layaway", {
    p_layaway_id: layawayId,
    p_user_id: user.id,
    p_reason: reason || "Sin motivo especificado",
  });

  if (error) return { error: error.message };

  revalidatePath("/apartados");
  revalidatePath("/productos");
  return { success: true };
}

export async function markLayawayDelivered(layawayId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("layaways")
    .update({ status: "delivered" })
    .eq("id", layawayId)
    .eq("status", "paid");

  if (error) return { error: error.message };
  revalidatePath("/apartados");
  return { success: true };
}
