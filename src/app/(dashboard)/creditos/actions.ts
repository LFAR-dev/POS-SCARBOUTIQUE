"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type CreditItem = { variant_id: string; quantity: number };

type CreateCreditInput = {
  customer_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  items: CreditItem[];
  deposit_amount: number;
  deposit_method: "cash" | "card" | "transfer" | "other";
  discount: number;
  notes: string | null;
  idempotency_key: string;
};

export async function createCredit(input: CreateCreditInput) {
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

  const { data, error } = await supabase.rpc("process_customer_credit", {
    p_user_id: user.id,
    p_cash_session_id: openSession?.id ?? null,
    p_customer_id: input.customer_id,
    p_customer_name: input.customer_name.trim(),
    p_customer_phone: input.customer_phone?.trim() || null,
    p_items: input.items,
    p_deposit:
      input.deposit_amount > 0
        ? { amount: input.deposit_amount, method: input.deposit_method }
        : null,
    p_discount: input.discount,
    p_notes: input.notes,
    p_idempotency_key: input.idempotency_key,
  });

  if (error) return { error: error.message };

  const result = data as {
    success: boolean;
    credit_id: string;
    folio?: string;
    total?: number;
    deposit?: number;
    balance?: number;
    due_date?: string;
    duplicate?: boolean;
  };

  if (!result.success) return { error: "No se pudo crear el crédito" };

  revalidatePath("/clientes");
  revalidatePath("/creditos");
  revalidatePath("/productos");
  revalidatePath("/pos");
  if (input.customer_id) revalidatePath("/clientes/" + input.customer_id);

  return {
    success: true,
    creditId: result.credit_id,
    folio: result.folio,
    total: result.total,
    deposit: result.deposit,
    balance: result.balance,
    dueDate: result.due_date,
  };
}

export async function registerCreditPayment(
  creditId: string,
  amount: number,
  method: "cash" | "card" | "transfer" | "other",
  reference: string | null
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const { data, error } = await supabase.rpc("register_credit_payment", {
    p_credit_id: creditId,
    p_amount: amount,
    p_method: method,
    p_user_id: user.id,
    p_reference: reference,
  });

  if (error) return { error: error.message };

  revalidatePath("/clientes");
  revalidatePath("/creditos");
  return { success: true, result: data };
}

export async function cancelCredit(creditId: string, reason: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const { error } = await supabase.rpc("cancel_credit", {
    p_credit_id: creditId,
    p_user_id: user.id,
    p_reason: reason || "Sin motivo especificado",
  });

  if (error) return { error: error.message };

  revalidatePath("/clientes");
  revalidatePath("/creditos");
  revalidatePath("/productos");
  return { success: true };
}

/**
 * Abono único a la cuenta de la clienta.
 * Supabase lo distribuye de forma atómica entre créditos anteriores abiertos.
 */
export async function registerCustomerCreditPayment(
  customerId: string,
  amount: number,
  method: "cash" | "card" | "transfer" | "other",
  reference: string | null,
  idempotencyKey: string
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };
  if (!customerId) return { error: "Clienta no identificada" };
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Monto inválido" };

  const { data, error } = await supabase.rpc("register_customer_credit_payment", {
    p_customer_id: customerId,
    p_amount: amount,
    p_method: method,
    p_user_id: user.id,
    p_reference: reference,
    p_idempotency_key: idempotencyKey,
  });
  if (error) return { error: error.message };
  revalidatePath("/clientes/" + customerId);
  revalidatePath("/clientes");
  revalidatePath("/creditos");
  revalidatePath("/caja");
  return { success: true, result: data };
}
