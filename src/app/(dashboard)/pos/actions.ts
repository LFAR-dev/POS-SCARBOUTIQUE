"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

type SaleItem = { variant_id: string; quantity: number };
type Payment = {
  method: "cash" | "card" | "transfer" | "other";
  amount: number;
  cash_received?: number;
  change_given?: number;
  reference?: string;
};

type ProcessSaleInput = {
  items: SaleItem[];
  payments: Payment[];
  discount: number;
  idempotency_key: string;
};

export async function processSale(input: ProcessSaleInput) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };
  if (!input.items.length) return { error: "El carrito está vacío" };
  if (!input.payments.length) return { error: "Agrega al menos un pago" };

  const totalPaid = input.payments.reduce((s, p) => s + p.amount, 0);

  const { data: openSession } = await supabase
    .from("cash_sessions")
    .select("id")
    .eq("status", "open")
    .maybeSingle();

  const { data, error } = await supabase.rpc("process_sale", {
    p_user_id: user.id,
    p_cash_session_id: openSession?.id ?? null,
    p_items: input.items,
    p_payments: input.payments,
    p_discount: input.discount,
    p_idempotency_key: input.idempotency_key,
    p_notes: null,
  });

  if (error) return { error: error.message };

  const result = data as {
    success: boolean;
    sale_id: string;
    folio?: string;
    total?: number;
    paid?: number;
    change?: number;
    duplicate?: boolean;
  };

  if (!result.success) return { error: "No se pudo procesar la venta" };
  if (result.duplicate) return { success: true, saleId: result.sale_id, duplicate: true };

  const { data: saleData } = await supabase
    .from("sales")
    .select(`
      id, folio, subtotal, discount, total, created_at,
      sale_items (product_name, variant_description, sku, quantity, unit_price, line_total),
      payments (method, amount, cash_received, change_given)
    `)
    .eq("id", result.sale_id)
    .single();

  revalidatePath("/pos");
  revalidatePath("/productos");
  revalidatePath("/caja");

  return {
    success: true,
    saleId: result.sale_id,
    folio: result.folio ?? saleData?.folio,
    total: result.total ?? saleData?.total,
    paid: result.paid ?? totalPaid,
    change: result.change ?? Math.max(0, totalPaid - (result.total ?? 0)),
    sale: saleData,
  };
}
