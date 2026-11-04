"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const settingsSchema = z.object({
  business_name: z.string().min(2, "Nombre requerido").max(120),
  tagline: z.string().max(60).optional(),
  address: z.string().max(200).optional(),
  phone: z.string().max(30).optional(),
  email: z.string().email("Correo inválido").optional().or(z.literal("")),
  rfc: z.string().max(20).optional(),
  ticket_footer: z.string().max(200).optional(),
});

export async function saveSettings(formData: FormData) {
  const parsed = settingsSchema.safeParse({
    business_name: formData.get("business_name"),
    tagline: formData.get("tagline") || undefined,
    address: formData.get("address") || undefined,
    phone: formData.get("phone") || undefined,
    email: formData.get("email") || undefined,
    rfc: formData.get("rfc") || undefined,
    ticket_footer: formData.get("ticket_footer") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const { error } = await supabase
    .from("business_settings")
    .update({
      business_name: parsed.data.business_name,
      tagline: parsed.data.tagline ?? null,
      address: parsed.data.address ?? null,
      phone: parsed.data.phone ?? null,
      email: parsed.data.email || null,
      rfc: parsed.data.rfc ?? null,
      ticket_footer: parsed.data.ticket_footer ?? null,
      updated_by: user.id,
    })
    .eq("id", 1);

  if (error) return { error: error.message };

  revalidatePath("/configuracion");
  revalidatePath("/pos");
  return { success: true };
}
