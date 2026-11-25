"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { CreditStatementData, CreditStatementItem, CreditStatementPayment } from "./credit-statement-types";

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

/**
 * Estado de cuenta de solo lectura. Para cuentas abiertas reúne todos los créditos
 * activos de la clienta (incluidos créditos anteriores); para una cuenta histórica
 * permite consultar exclusivamente el crédito liquidado solicitado.
 */
export async function getCustomerCreditStatement(
  customerId: string,
  creditId?: string
): Promise<{ error: string | null; data: CreditStatementData | null }> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "La sesión ha expirado. Inicia sesión nuevamente.", data: null };

  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuid.test(customerId) || (creditId && !uuid.test(creditId))) {
    return { error: "Identificador de cuenta inválido.", data: null };
  }

  let query = supabase
    .from("credits")
    .select(`
      id, folio, customer_id, status, subtotal, discount, total, deposit, paid, balance,
      purchase_date, due_date, created_at,
      credit_items (id, product_name, variant_description, sku, quantity, unit_price, line_total, created_at),
      credit_payments (id, amount, method, reference, created_at, account_operation_id)
    `)
    .eq("customer_id", customerId)
    .in("status", creditId ? ["active", "paid"] : ["active"])
    .order("created_at", { ascending: true });
  if (creditId) query = query.eq("id", creditId);

  const [customerResult, creditResult, settingsResult] = await Promise.all([
    supabase.from("customers").select("id, full_name, phone").eq("id", customerId).maybeSingle(),
    query,
    supabase.from("business_settings")
      .select("business_name, tagline, logo_url, ticket_show_logo, whatsapp_phone")
      .eq("id", 1).maybeSingle(),
  ]);

  if (customerResult.error || !customerResult.data) {
    return { error: "No fue posible consultar el perfil de la clienta.", data: null };
  }
  if (creditResult.error) return { error: "No se pudo consultar la cuenta de crédito.", data: null };
  if (settingsResult.error) return { error: "No se pudo consultar el logotipo de la boutique.", data: null };

  const credits = creditResult.data ?? [];
  if (!credits.length) {
    return { error: creditId ? "Este crédito ya no está disponible." : "Esta clienta no tiene créditos activos.", data: null };
  }
  const subtotal = credits.reduce((sum, cr) => sum + Number(cr.subtotal), 0);
  const discount = credits.reduce((sum, cr) => sum + Number(cr.discount), 0);
  const total = credits.reduce((sum, cr) => sum + Number(cr.total), 0);
  const deposit = credits.reduce((sum, cr) => sum + Number(cr.deposit), 0);
  const paid = credits.reduce((sum, cr) => sum + Number(cr.paid), 0);
  const balance = credits.reduce((sum, cr) => sum + Number(cr.balance), 0);
  if (Math.abs(total - paid - balance) > 0.03) {
    return { error: "Se detectó una diferencia contable. Revisa la cuenta antes de compartirla.", data: null };
  }

  const items: CreditStatementItem[] = credits.flatMap((cr) =>
    (cr.credit_items ?? []).map((it) => ({
      id: it.id,
      product_name: it.product_name,
      variant_description: it.variant_description,
      sku: it.sku,
      quantity: Number(it.quantity),
      unit_price: Number(it.unit_price),
      line_total: Number(it.line_total),
      created_at: it.created_at,
      folio: cr.folio,
    }))
  ).sort((a, b) => a.created_at.localeCompare(b.created_at));

  // Un abono a la cuenta global puede registrarse en dos créditos antiguos.
  // Agrupar por operación conserva la fecha y evita mostrarlo como dos pagos distintos.
  const grouped = new Map<string, CreditStatementPayment>();
  for (const cr of credits) {
    for (const payment of cr.credit_payments ?? []) {
      const key = payment.account_operation_id ? "op:" + payment.account_operation_id : "payment:" + payment.id;
      const existing = grouped.get(key);
      if (existing) {
        existing.amount += Number(payment.amount);
        if (payment.created_at < existing.created_at) existing.created_at = payment.created_at;
      } else {
        grouped.set(key, {
          id: key,
          amount: Number(payment.amount),
          method: payment.method,
          reference: payment.reference,
          created_at: payment.created_at,
        });
      }
    }
  }
  const payments = Array.from(grouped.values()).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const first = credits[0];
  const settings = settingsResult.data;
  const data: CreditStatementData = {
    customer: customerResult.data,
    settings: {
      business_name: settings?.business_name || "Scarlett Boutique",
      tagline: settings?.tagline || null,
      logo_url: settings?.logo_url || null,
      ticket_show_logo: settings?.ticket_show_logo ?? true,
      whatsapp_phone: settings?.whatsapp_phone || null,
    },
    scope: credits.every((cr) => cr.status === "paid") ? "paid" : "active",
    folios: credits.map((cr) => cr.folio),
    opened_at: first.created_at,
    due_date: credits.reduce<string | null>(
      (nearest, cr) => !nearest || cr.due_date < nearest ? cr.due_date : nearest, null
    ),
    issued_at: new Date().toISOString(),
    subtotal, discount, total, deposit, paid, balance, items, payments,
  };
  return { error: null, data };
}
