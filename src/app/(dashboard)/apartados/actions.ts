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


export type ExchangeLayawayItemInput = {
  layaway_id: string;
  old_item_id: string;
  new_variant_id: string;
  quantity: number;
  expected_old_quantity: number;
  expected_old_price: number;
  expected_new_price: number;
  expected_total: number;
  expected_paid: number;
  reason: string;
  request_id: string;
};

const isUuid = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const hasCents = (value: number) =>
  Number.isFinite(value) && value >= 0 && Math.abs(value * 100 - Math.round(value * 100)) < 0.00001;

/**
 * Sustitución atómica: una prenda vuelve al inventario y otra queda reservada.
 * Las cantidades abonadas y cada renglón de layaway_payments permanecen intactos.
 * Toda la modificación ocurre en UNA función SQL con bloqueos, auditoría e idempotencia.
 */
export async function exchangeLayawayItem(input: ExchangeLayawayItemInput) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión ha expirado. Inicia sesión nuevamente." };

  if (![input.layaway_id, input.old_item_id, input.new_variant_id, input.request_id].every(isUuid)) {
    return { error: "Los identificadores del cambio no son válidos." };
  }
  if (
    !Number.isSafeInteger(input.quantity) ||
    !Number.isSafeInteger(input.expected_old_quantity) ||
    input.quantity <= 0 ||
    input.expected_old_quantity < input.quantity ||
    ![
      input.expected_old_price, input.expected_new_price,
      input.expected_total, input.expected_paid,
    ].every(hasCents)
  ) {
    return { error: "Revisa cantidad, precios e importes antes de cambiar la prenda." };
  }
  const reason = input.reason?.trim();
  if (!reason || reason.length < 8 || reason.length > 400) {
    return { error: "Indica un motivo de 8 a 400 caracteres." };
  }

  const { data, error } = await supabase.rpc("exchange_layaway_item", {
    p_layaway_id: input.layaway_id,
    p_old_item_id: input.old_item_id,
    p_new_variant_id: input.new_variant_id,
    p_quantity: input.quantity,
    p_expected_old_quantity: input.expected_old_quantity,
    p_expected_old_price: input.expected_old_price,
    p_expected_new_price: input.expected_new_price,
    p_expected_total: input.expected_total,
    p_expected_paid: input.expected_paid,
    p_reason: reason,
    p_request_id: input.request_id,
  });

  if (error) return { error: error.message };
  const result = data as {
    success?: boolean;
    duplicate?: boolean;
    total?: number;
    paid?: number;
    balance?: number;
    status?: string;
  } | null;
  if (!result?.success) return { error: "No se pudo confirmar el cambio de prenda." };

  revalidatePath("/apartados");
  revalidatePath("/productos");
  revalidatePath("/pos");
  revalidatePath("/clientes");
  return { success: true, result };
}
