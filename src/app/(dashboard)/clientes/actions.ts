"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const customerSchema = z.object({
  full_name: z.string().min(2, "Nombre requerido").max(120),
  phone: z.string().max(30).optional(),
  email: z.string().email("Correo inválido").optional().or(z.literal("")),
  notes: z.string().max(300).optional(),
});

export async function createCustomer(formData: FormData) {
  const parsed = customerSchema.safeParse({
    full_name: formData.get("full_name"),
    phone: formData.get("phone") || undefined,
    email: formData.get("email") || undefined,
    notes: formData.get("notes") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("customers").insert({
    full_name: parsed.data.full_name,
    phone: parsed.data.phone ?? null,
    email: parsed.data.email || null,
    notes: parsed.data.notes ?? null,
  });

  if (error) return { error: error.message };
  revalidatePath("/clientes");
  return { success: true };
}

export async function updateCustomer(id: string, formData: FormData) {
  const parsed = customerSchema.safeParse({
    full_name: formData.get("full_name"),
    phone: formData.get("phone") || undefined,
    email: formData.get("email") || undefined,
    notes: formData.get("notes") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("customers")
    .update({
      full_name: parsed.data.full_name,
      phone: parsed.data.phone ?? null,
      email: parsed.data.email || null,
      notes: parsed.data.notes ?? null,
    })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/clientes");
  return { success: true };
}

export async function deleteCustomer(id: string) {
  const supabase = await createClient();

  const { count } = await supabase
    .from("layaways")
    .select("id", { count: "exact", head: true })
    .eq("customer_id", id)
    .in("status", ["active"]);

  if (count && count > 0) {
    return { error: `Este cliente tiene ${count} apartado(s) activo(s). Cancélalos antes de eliminarlo.` };
  }

  const { error } = await supabase.from("customers").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/clientes");
  return { success: true };
}
