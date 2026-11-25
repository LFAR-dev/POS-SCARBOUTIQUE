"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type HelpReport = {
  id: string;
  kind: "issue" | "improvement" | "question";
  title: string;
  description: string;
  status: "new" | "reviewing" | "resolved";
  developer_notes: string | null;
  created_at: string;
};

export type HelpSettings = {
  ai_enabled: boolean;
  voice_enabled: boolean;
  reports_enabled: boolean;
  allow_credit_adjustment: boolean;
  allow_product_archive: boolean;
  daily_question_limit: number;
  monthly_question_limit: number;
  max_output_tokens: number;
};

async function currentUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

async function checkAdmin() {
  const { supabase, user } = await currentUser();
  if (!user) return { supabase, user: null, isAdmin: false };
  const { data: profile } = await supabase.from("profiles")
    .select("role,is_active").eq("id", user.id).maybeSingle();
  return { supabase, user, isAdmin: profile?.role === "admin" && profile?.is_active === true };
}

async function checkSupportOwner() {
  const { supabase, user } = await currentUser();
  if (!user) return { supabase, user: null, isSupportOwner: false };
  const { data, error } = await supabase.rpc("is_scarlett_support_owner");
  return { supabase, user, isSupportOwner: !error && data === true };
}

export async function saveAssistantPreferences(next: HelpSettings) {
  const { supabase, user, isSupportOwner } = await checkSupportOwner();
  if (!user || !isSupportOwner) return { error: "Solo el soporte técnico autorizado puede configurar Ayuda Scarlett." };
  if (!next || typeof next !== "object") return { error: "Configuración inválida." };
  const daily = Number(next.daily_question_limit);
  const monthly = Number(next.monthly_question_limit);
  const tokens = Number(next.max_output_tokens);
  if (!Number.isSafeInteger(daily) || daily < 1 || daily > 200 ||
      !Number.isSafeInteger(monthly) || monthly < 1 || monthly > 5000 ||
      !Number.isSafeInteger(tokens) || tokens < 120 || tokens > 450) {
    return { error: "Límites inválidos: diario 1–200; mensual 1–5000." };
  }
  const fields = [
    "ai_enabled","voice_enabled","reports_enabled",
    "allow_credit_adjustment","allow_product_archive",
  ] as const;
  if (fields.some((key) => typeof next[key] !== "boolean")) {
    return { error: "La configuración recibida no es válida." };
  }
  const { error } = await supabase.from("assistant_settings").update({
    ...Object.fromEntries(fields.map(key => [key, next[key]])),
    daily_question_limit: daily,
    monthly_question_limit: monthly,
    max_output_tokens: tokens,
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  }).eq("id", 1);
  if (error) return { error: error.message };
  revalidatePath("/configuracion/ayuda");
  return { success: true };
}

export async function submitAssistantReport(input: {
  kind: "issue" | "improvement" | "question";
  title: string;
  description: string;
}) {
  const { supabase, user } = await currentUser();
  if (!user) return { error: "Inicia sesión para enviar el reporte." };
  const { data: settings } = await supabase.from("assistant_settings")
    .select("reports_enabled").eq("id", 1).maybeSingle();
  if (settings?.reports_enabled !== true) {
    return { error: "El buzón de reportes está desactivado temporalmente." };
  }
  const kind = input?.kind;
  if (!input || typeof kind !== "string" || !["issue","improvement","question"].includes(kind) ||
      typeof input.title !== "string" || typeof input.description !== "string" ||
      input.title.trim().length < 4 || input.title.trim().length > 160 ||
      input.description.trim().length < 10 || input.description.trim().length > 3000) {
    return { error: "Escribe un título (4–160 caracteres) y descripción (10–3000 caracteres)." };
  }
  const { data, error } = await supabase.from("assistant_reports")
    .insert({
      created_by: user.id,
      kind,
      title: input.title.trim(),
      description: input.description.trim(),
    }).select("id").single();
  if (error) return { error: error.message };
  revalidatePath("/configuracion/ayuda");
  return { success: true, id: data.id };
}

export async function updateAssistantReport(input: {
  id: string;
  status: "new" | "reviewing" | "resolved";
  note: string;
}) {
  const { supabase, isSupportOwner } = await checkSupportOwner();
  if (!isSupportOwner) return { error: "Solo el soporte técnico autorizado puede gestionar reportes." };
  if (!input || typeof input.id !== "string" || typeof input.note !== "string" || !/^[0-9a-f-]{36}$/i.test(input.id) ||
      !["new","reviewing","resolved"].includes(input.status) ||
      input.note.length > 2000) return { error: "Reporte no válido." };
  const { error } = await supabase.from("assistant_reports").update({
    status: input.status,
    developer_notes: input.note.trim() || null,
    resolved_at: input.status === "resolved" ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  }).eq("id", input.id);
  if (error) return { error: error.message };
  revalidatePath("/configuracion/ayuda");
  return { success: true };
}

/** Ambos comandos obligan a tener rol admin, permiso habilitado y confirmación
 * validada también en el RPC de Supabase (no se confía solo en el navegador).
 */
export async function confirmAdminCreditAdjustment(input: {
  creditId: string;
  newBalance: number;
  expectedBalance: number;
  reason: string;
  confirmation: string;
}) {
  const { supabase, isAdmin } = await checkAdmin();
  if (!isAdmin) return { error: "No tienes autorización administrativa." };
  if (!input || typeof input.reason !== "string" || typeof input.confirmation !== "string" || !Number.isFinite(input.newBalance) || !Number.isFinite(input.expectedBalance) ||
      input.newBalance < 0 || input.reason.trim().length < 10 ||
      input.confirmation !== "CONFIRMAR AJUSTE") return { error: "Revisa los importes y la confirmación." };
  const { data, error } = await supabase.rpc("assistant_adjust_credit_balance", {
    p_credit_id: input.creditId,
    p_new_balance: input.newBalance,
    p_expected_balance: input.expectedBalance,
    p_reason: input.reason.trim(),
    p_confirmation: input.confirmation,
  });
  if (error) return { error: error.message };
  revalidatePath("/creditos");
  revalidatePath("/clientes");
  revalidatePath("/configuracion/ayuda");
  return { success: true, result: data };
}

export async function confirmAdminProductArchive(input: {
  productId: string;
  reason: string;
  confirmation: string;
}) {
  const { supabase, isAdmin } = await checkAdmin();
  if (!isAdmin) return { error: "No tienes autorización administrativa." };
  if (!input || typeof input.reason !== "string" || typeof input.confirmation !== "string" || input.confirmation !== "ARCHIVAR PRODUCTO" || input.reason.trim().length < 10) {
    return { error: "Se requiere la confirmación literal y un motivo de al menos 10 caracteres." };
  }
  const { data, error } = await supabase.rpc("assistant_archive_product", {
    p_product_id: input.productId,
    p_expected_active: true,
    p_reason: input.reason.trim(),
    p_confirmation: input.confirmation,
  });
  if (error) return { error: error.message };
  revalidatePath("/productos");
  revalidatePath("/pos");
  revalidatePath("/configuracion/ayuda");
  return { success: true, result: data };
}
