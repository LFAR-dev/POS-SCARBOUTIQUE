"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const categorySchema = z.object({
  name: z.string().min(2, "Mínimo 2 caracteres").max(60, "Máximo 60 caracteres"),
  description: z.string().max(200).optional(),
});

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function createCategory(formData: FormData) {
  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  const slug = slugify(parsed.data.name);

  const { error } = await supabase.from("categories").insert({
    name: parsed.data.name,
    slug,
    description: parsed.data.description ?? null,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "Ya existe una categoría con ese nombre" };
    }
    return { error: error.message };
  }

  revalidatePath("/categorias");
  return { success: true };
}

export async function updateCategory(id: string, formData: FormData) {
  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const slug = slugify(parsed.data.name);

  const { error } = await supabase
    .from("categories")
    .update({
      name: parsed.data.name,
      slug,
      description: parsed.data.description ?? null,
    })
    .eq("id", id);

  if (error) {
    if (error.code === "23505") {
      return { error: "Ya existe una categoría con ese nombre" };
    }
    return { error: error.message };
  }

  revalidatePath("/categorias");
  return { success: true };
}

export async function toggleCategoryActive(
  id: string,
  isActive: boolean
): Promise<void> {
  const supabase = await createClient();
  await supabase
    .from("categories")
    .update({ is_active: !isActive })
    .eq("id", id);

  revalidatePath("/categorias");
}

export async function deleteCategory(id: string) {
  const supabase = await createClient();

  const { count, error: countError } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("category_id", id);

  if (countError) {
    return { error: "No se pudo verificar la categoría" };
  }

  if (count && count > 0) {
    return {
      error: `Esta categoría tiene ${count} producto${count === 1 ? "" : "s"} asociado${count === 1 ? "" : "s"}. Desactívala o reasigna los productos antes de eliminarla.`,
      hasProducts: true,
      productCount: count,
    };
  }

  const { error } = await supabase.from("categories").delete().eq("id", id);

  if (error) {
    return { error: "No se pudo eliminar la categoría" };
  }

  revalidatePath("/categorias");
  return { success: true };
}

export async function countProductsByCategory() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("category_id")
    .eq("is_active", true);
  if (error) return {};
  const counts: Record<string, number> = {};
  (data ?? []).forEach((p: any) => {
    if (p.category_id) {
      counts[p.category_id] = (counts[p.category_id] ?? 0) + 1;
    }
  });
  return counts;
}
