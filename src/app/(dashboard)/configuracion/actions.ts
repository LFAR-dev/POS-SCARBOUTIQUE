"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const settingsSchema = z.object({
  business_name: z.string().min(2).max(120),
  tagline: z.string().max(60).optional(),
  address: z.string().max(200).optional(),
  email: z.string().email().optional().or(z.literal("")),
  rfc: z.string().max(20).optional(),
  logo_url: z.string().url().optional().or(z.literal("")),
  logo_width: z.coerce.number().min(20).max(300).optional(),
  logo_height: z.coerce.number().min(20).max(300).optional(),
  logo_position: z.enum(["left", "center", "right"]).optional(),
  ticket_footer: z.string().max(300).optional(),
  ticket_policies: z.string().max(1000).optional(),
  ticket_iva_enabled: z.coerce.boolean().optional(),
  ticket_iva_rate: z.coerce.number().min(0).max(100).optional(),
  ticket_show_logo: z.coerce.boolean().optional(),
  ticket_font_scale: z.coerce.number().min(0.75).max(1.5).optional(),
  ticket_image_scale: z.coerce.number().min(0.75).max(2).optional(),
  social_instagram: z.string().max(80).optional(),
  social_facebook: z.string().max(80).optional(),
  whatsapp_phone: z.string().max(30).optional(),
});

export async function saveSettings(formData: FormData) {
  const parsed = settingsSchema.safeParse({
    business_name: formData.get("business_name"),
    tagline: formData.get("tagline") || undefined,
    address: formData.get("address") || undefined,
    email: formData.get("email") || undefined,
    rfc: formData.get("rfc") || undefined,
    logo_url: formData.get("logo_url") || undefined,
    logo_width: formData.get("logo_width") || undefined,
    logo_height: formData.get("logo_height") || undefined,
    logo_position: formData.get("logo_position") || undefined,
    ticket_footer: formData.get("ticket_footer") || undefined,
    ticket_policies: formData.get("ticket_policies") || undefined,
    ticket_iva_enabled: formData.get("ticket_iva_enabled") === "on",
    ticket_iva_rate: formData.get("ticket_iva_rate") || undefined,
    ticket_show_logo: formData.get("ticket_show_logo") === "on",
    ticket_font_scale: formData.get("ticket_font_scale") || undefined,
    ticket_image_scale: formData.get("ticket_image_scale") || undefined,
    social_instagram: formData.get("social_instagram") || undefined,
    social_facebook: formData.get("social_facebook") || undefined,
    whatsapp_phone: formData.get("whatsapp_phone") || undefined,
  });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const { error } = await supabase
    .from("business_settings")
    .update({
      business_name: parsed.data.business_name,
      tagline: parsed.data.tagline ?? null,
      address: parsed.data.address ?? null,
      email: parsed.data.email || null,
      rfc: parsed.data.rfc ?? null,
      logo_url: parsed.data.logo_url || null,
      logo_width: parsed.data.logo_width ?? 80,
      logo_height: parsed.data.logo_height ?? 80,
      logo_position: parsed.data.logo_position ?? "center",
      ticket_footer: parsed.data.ticket_footer ?? null,
      ticket_policies: parsed.data.ticket_policies ?? null,
      ticket_iva_enabled: parsed.data.ticket_iva_enabled ?? false,
      ticket_iva_rate: parsed.data.ticket_iva_rate ?? 16,
      ticket_show_logo: parsed.data.ticket_show_logo ?? true,
      ticket_font_scale: parsed.data.ticket_font_scale ?? 1.0,
      ticket_image_scale: parsed.data.ticket_image_scale ?? 1.0,
      social_instagram: parsed.data.social_instagram ?? null,
      social_facebook: parsed.data.social_facebook ?? null,
      whatsapp_phone: parsed.data.whatsapp_phone ?? null,
      updated_by: user.id,
    })
    .eq("id", 1);

  if (error) return { error: error.message };

  revalidatePath("/configuracion");
  revalidatePath("/pos");
  return { success: true };
}
