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


type CustomerLink = {
  customer: { id: string; full_name: string; phone: string | null };
  created: boolean;
};

/** Reutiliza únicamente coincidencias verificables; nunca vincula por teléfono solamente. */
async function resolveCustomer(
  supabase: Awaited<ReturnType<typeof createClient>>,
  customerId: string | null,
  rawName: string,
  rawPhone: string | null
): Promise<{ data: CustomerLink | null; error: string | null }> {
  const name = rawName.trim().replace(/\s+/g, " ");
  const phone = rawPhone?.trim() || null;
  if (name.length < 2 || name.length > 120) {
    return { data: null, error: "El nombre debe tener entre 2 y 120 caracteres." };
  }
  if (phone && (phone.length > 30 || phone.replace(/\D/g, "").length < 7)) {
    return { data: null, error: "Revisa el número de teléfono." };
  }

  if (customerId) {
    const { data, error } = await supabase.from("customers")
      .select("id, full_name, phone")
      .eq("id", customerId).eq("is_active", true).maybeSingle();
    if (error || !data) return { data: null, error: "La clienta seleccionada no existe o está inactiva." };
    // El registro de clientes es la fuente de identidad de una clienta seleccionada.
    if (phone && phone !== data.phone) {
      const updated = await supabase.from("customers")
        .update({ phone }).eq("id", data.id).select("id, full_name, phone").single();
      if (updated.error || !updated.data) return { data: null, error: "No se pudo actualizar el teléfono de la clienta." };
      return { data: { customer: updated.data, created: false }, error: null };
    }
    return { data: { customer: data, created: false }, error: null };
  }

  const { data: available, error: readError } = await supabase.from("customers")
    .select("id, full_name, phone").eq("is_active", true).order("full_name");
  if (readError) return { data: null, error: "No se pudo revisar el catálogo de clientas." };

  const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase("es-MX");
  const digits = (value: string | null) => (value || "").replace(/\D/g, "");
  const candidates = (available || []).filter((c) => normalize(c.full_name) === normalize(name));

  if (phone) {
    const same = candidates.find((c) => digits(c.phone) === digits(phone));
    if (same) return { data: { customer: same, created: false }, error: null };
    // Si el único perfil con ese nombre no tenía teléfono, se completa.
    const empty = candidates.filter((c) => !c.phone);
    if (candidates.length === 1 && empty.length === 1) {
      const updated = await supabase.from("customers")
        .update({ phone }).eq("id", empty[0].id)
        .select("id, full_name, phone").single();
      if (updated.error || !updated.data) return { data: null, error: "No se pudo actualizar el teléfono." };
      return { data: { customer: updated.data, created: false }, error: null };
    }
  } else if (candidates.length === 1) {
    return { data: { customer: candidates[0], created: false }, error: null };
  } else if (candidates.length > 1) {
    return { data: null, error: "Hay varias clientas con ese nombre. Selecciona la correcta del listado." };
  }

  const { data: created, error: insertError } = await supabase.from("customers")
    .insert({ full_name: name, phone }).select("id, full_name, phone").single();
  if (insertError || !created) return { data: null, error: "No se pudo registrar la nueva clienta." };
  return { data: { customer: created, created: true }, error: null };
}

export async function createLayaway(input: CreateLayawayInput) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  if (!input.items.length) return { error: "Agrega al menos un producto" };
  if (!input.customer_name.trim()) return { error: "El nombre de la clienta es requerido" };

  const resolved = await resolveCustomer(supabase, input.customer_id, input.customer_name, input.customer_phone);
  if (resolved.error || !resolved.data) return { error: resolved.error || "No se pudo guardar la clienta" };
  const { customer } = resolved.data;

  const { data: openSession } = await supabase
    .from("cash_sessions")
    .select("id")
    .eq("status", "open")
    .maybeSingle();

  const { data, error } = await supabase.rpc("process_layaway", {
    p_user_id: user.id,
    p_cash_session_id: openSession?.id ?? null,
    p_customer_name: customer.full_name,
    p_customer_phone: customer.phone,
    p_customer_id: customer.id,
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

  if (error) return { error: error.message + (resolved.data.created ? " La clienta quedó registrada, pero el apartado no se creó." : "") };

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
  revalidatePath("/clientes/" + customer.id);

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


/**
 * Datos actualizados para compartir el estado de un apartado.
 * Solo consulta información: no registra pagos ni modifica inventario.
 */
export async function getLayawayShareDetails(layawayId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado", data: null };

  const [{ data: layaway, error: layawayError }, { data: settings, error: settingsError }] =
    await Promise.all([
      supabase
        .from("layaways")
        .select("folio, customer_name, created_at, due_date, status, subtotal, discount, total, deposit, paid, balance, layaway_items(product_name, variant_description, sku, quantity, unit_price, line_total), layaway_payments(amount, method, created_at)")
        .eq("id", layawayId)
        .in("status", ["active", "paid"])
        .single(),
      supabase
        .from("business_settings")
        .select("business_name, tagline, logo_url, ticket_show_logo, whatsapp_phone")
        .eq("id", 1)
        .maybeSingle(),
    ]);

  if (layawayError || !layaway) {
    return { error: "No se encontró un apartado activo o liquidado.", data: null };
  }
  if (settingsError) {
    return { error: "No se pudo cargar la configuración del logotipo.", data: null };
  }

  return { error: null, data: { layaway, settings } };
}


/** Permite recuperar un apartado anterior que se guardó sin vincular a Clientes. */
export async function linkLayawayCustomer(layawayId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const { data: layaway, error } = await supabase.from("layaways")
    .select("id, customer_id, customer_name, customer_phone")
    .eq("id", layawayId).single();
  if (error || !layaway) return { error: "Apartado no encontrado" };
  if (layaway.customer_id) return { success: true, customerId: layaway.customer_id };

  const resolved = await resolveCustomer(supabase, null, layaway.customer_name, layaway.customer_phone);
  if (resolved.error || !resolved.data) return { error: resolved.error || "No se pudo vincular la clienta" };
  const { customer } = resolved.data;

  const linked = await supabase.from("layaways")
    .update({ customer_id: customer.id })
    .eq("id", layawayId).is("customer_id", null).select("id");
  if (linked.error) return { error: "No se pudo vincular el apartado al perfil." };

  if (!linked.data?.length) {
    const latest = await supabase.from("layaways").select("customer_id").eq("id", layawayId).single();
    if (latest.error || !latest.data?.customer_id) return { error: "No se pudo confirmar el perfil de la clienta." };
    return { success: true, customerId: latest.data.customer_id };
  }
  revalidatePath("/clientes");
  revalidatePath("/apartados");
  revalidatePath("/clientes/" + customer.id);
  return { success: true, customerId: customer.id };
}


type ExchangeLayawayItemInput = {
  layawayId: string;
  oldItemId: string;
  newVariantId: string;
  quantity: number;
  expectedOldQuantity: number;
  expectedTotal: number;
  expectedPaid: number;
  expectedNewPrice: number;
  reason: string;
  operationKey: string;
};

/**
 * Sustitución atómica de una prenda apartada. El RPC en Supabase comprueba
 * existencias y precio actual, devuelve stock antiguo, reserva el nuevo,
 * conserva todos los abonos y registra la auditoría.
 *
 * Requiere migración 20261125190000_apartados_cambio_prenda.sql en Supabase.
 */
export async function exchangeLayawayItem(input: ExchangeLayawayItemInput) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "La sesión expiró. Inicia sesión de nuevo." };

  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (![input.layawayId, input.oldItemId, input.newVariantId, input.operationKey].every(v=>uuid.test(v))) {
    return { error: "Uno de los identificadores no es válido." };
  }
  if (!Number.isSafeInteger(input.quantity) || input.quantity <= 0 ||
      !Number.isSafeInteger(input.expectedOldQuantity) || input.expectedOldQuantity < input.quantity) {
    return { error: "La cantidad a intercambiar es inválida." };
  }
  if (![input.expectedTotal, input.expectedPaid, input.expectedNewPrice]
      .every(v=>Number.isFinite(v) && v>=0 && Math.abs(v*100-Math.round(v*100))<0.00001)) {
    return { error: "Los importes deben ser válidos y tener como máximo dos decimales." };
  }
  if (!input.reason || input.reason.trim().length<5 || input.reason.trim().length>500) {
    return { error: "Indica un motivo de 5 a 500 caracteres." };
  }

  const { data, error } = await supabase.rpc("exchange_layaway_item", {
    p_layaway_id: input.layawayId,
    p_old_item_id: input.oldItemId,
    p_new_variant_id: input.newVariantId,
    p_quantity: input.quantity,
    p_expected_total: input.expectedTotal,
    p_expected_paid: input.expectedPaid,
    p_expected_old_quantity: input.expectedOldQuantity,
    p_expected_new_unit_price: input.expectedNewPrice,
    p_reason: input.reason.trim(),
    p_operation_key: input.operationKey,
  });

  if (error) return { error: error.message };
  if (!data || data.success !== true) return { error: "No se pudo confirmar el cambio de prenda." };

  revalidatePath("/apartados");
  revalidatePath("/productos");
  revalidatePath("/pos");
  revalidatePath("/clientes");

  return {
    success: true,
    newTotal: Number(data.new_total),
    newBalance: Number(data.new_balance),
    paid: Number(data.paid),
    duplicate: Boolean(data.duplicate),
  };
}
