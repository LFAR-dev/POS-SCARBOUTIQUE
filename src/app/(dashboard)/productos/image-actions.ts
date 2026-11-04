"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

const BUCKET = "product-images";
const MAX_SIZE = 2 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export async function uploadProductImage(productId: string, formData: FormData) {
  const file = formData.get("file") as File | null;
  if (!file) return { error: "No se recibió archivo" };

  if (file.size > MAX_SIZE) return { error: "La imagen excede 2MB" };
  if (!ALLOWED.includes(file.type)) {
    return { error: "Formato no soportado. Usa JPG, PNG o WEBP" };
  }

  const supabase = await createClient();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
  const fileName = `${productId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(fileName, file, { contentType: file.type, upsert: false });

  if (uploadError) return { error: uploadError.message };

  const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(fileName);

  const { data: existing } = await supabase
    .from("product_images")
    .select("id")
    .eq("product_id", productId)
    .limit(1);

  const isPrimary = !existing || existing.length === 0;

  const { error: dbError } = await supabase.from("product_images").insert({
    product_id: productId,
    storage_path: urlData.publicUrl,
    is_primary: isPrimary,
    display_order: existing?.length ?? 0,
  });

  if (dbError) {
    await supabase.storage.from(BUCKET).remove([fileName]);
    return { error: dbError.message };
  }

  revalidatePath("/productos");
  return { success: true, url: urlData.publicUrl };
}

export async function uploadPendingImages(productId: string, files: FormData) {
  const supabase = await createClient();
  const urls: { id: string; url: string; is_primary: boolean }[] = [];
  const allFiles = files.getAll("files") as File[];

  for (let i = 0; i < allFiles.length; i++) {
    const file = allFiles[i];
    if (file.size > MAX_SIZE) continue;
    if (!ALLOWED.includes(file.type)) continue;

    const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const fileName = `${productId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(fileName, file, { contentType: file.type, upsert: false });

    if (uploadError) continue;

    const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(fileName);

    const { data: dbData, error: dbError } = await supabase
      .from("product_images")
      .insert({
        product_id: productId,
        storage_path: urlData.publicUrl,
        is_primary: i === 0,
        display_order: i,
      })
      .select("id")
      .single();

    if (!dbError && dbData) {
      urls.push({ id: dbData.id, url: urlData.publicUrl, is_primary: i === 0 });
    }
  }

  revalidatePath("/productos");
  return { success: true, images: urls };
}

export async function deleteProductImage(imageId: string) {
  const supabase = await createClient();

  const { data: image } = await supabase
    .from("product_images")
    .select("storage_path, product_id, is_primary")
    .eq("id", imageId)
    .single();

  if (!image) return { error: "Imagen no encontrada" };

  const path = image.storage_path.split(`/${BUCKET}/`)[1];
  if (path) await supabase.storage.from(BUCKET).remove([path]);

  const { error } = await supabase.from("product_images").delete().eq("id", imageId);
  if (error) return { error: error.message };

  if (image.is_primary) {
    const { data: next } = await supabase
      .from("product_images")
      .select("id")
      .eq("product_id", image.product_id)
      .order("display_order", { ascending: true })
      .limit(1);

    if (next && next.length > 0) {
      await supabase
        .from("product_images")
        .update({ is_primary: true })
        .eq("id", next[0].id);
    }
  }

  revalidatePath("/productos");
  return { success: true };
}

export async function setPrimaryImage(imageId: string, productId: string) {
  const supabase = await createClient();

  await supabase
    .from("product_images")
    .update({ is_primary: false })
    .eq("product_id", productId);

  const { error } = await supabase
    .from("product_images")
    .update({ is_primary: true })
    .eq("id", imageId);

  if (error) return { error: error.message };
  revalidatePath("/productos");
  return { success: true };
}
