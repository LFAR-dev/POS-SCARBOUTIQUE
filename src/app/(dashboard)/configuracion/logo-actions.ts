"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

const BUCKET = "business-logos";
const MAX_SIZE = 2 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];

export async function uploadLogo(formData: FormData) {
  const file = formData.get("file") as File | null;
  if (!file) return { error: "No se recibió imagen" };

  if (file.size > MAX_SIZE) return { error: "La imagen excede 2MB" };
  if (!ALLOWED.includes(file.type)) {
    return { error: "Formato no soportado. Usa JPG, PNG, WEBP o SVG" };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  // Eliminar logo anterior si existe
  const { data: existing } = await supabase
    .from("business_settings")
    .select("logo_url")
    .eq("id", 1)
    .single();

  if (existing?.logo_url) {
    const path = existing.logo_url.split(`/${BUCKET}/`)[1];
    if (path) await supabase.storage.from(BUCKET).remove([path]);
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
  const fileName = `logo-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(fileName, file, { contentType: file.type, upsert: true });

  if (uploadError) return { error: uploadError.message };

  const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(fileName);

  const { error: dbError } = await supabase
    .from("business_settings")
    .update({ logo_url: urlData.publicUrl })
    .eq("id", 1);

  if (dbError) return { error: dbError.message };

  revalidatePath("/configuracion");
  return { success: true, url: urlData.publicUrl };
}

export async function removeLogo() {
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("business_settings")
    .select("logo_url")
    .eq("id", 1)
    .single();

  if (existing?.logo_url) {
    const path = existing.logo_url.split(`/${BUCKET}/`)[1];
    if (path) await supabase.storage.from(BUCKET).remove([path]);
  }

  const { error } = await supabase
    .from("business_settings")
    .update({ logo_url: null })
    .eq("id", 1);

  if (error) return { error: error.message };

  revalidatePath("/configuracion");
  return { success: true };
}
