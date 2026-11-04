"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { productSchema, type ProductInput } from "./validators";
import { generateQRCode } from "./qr-utils";

export async function createProduct(
  input: ProductInput & { client_request_id?: string }
) {
  const parsed = productSchema.safeParse(input);

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado" };

  if (input.client_request_id) {
    const { data: existing } = await supabase
      .from("products")
      .select("id")
      .eq("client_request_id", input.client_request_id)
      .maybeSingle();

    if (existing) {
      return { success: true, productId: existing.id, duplicate: true };
    }
  }

  const { data: product, error: productError } = await supabase
    .from("products")
    .insert({
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      brand: parsed.data.brand ?? null,
      category_id: parsed.data.category_id ?? null,
      created_by: user.id,
      client_request_id: input.client_request_id ?? null,
    })
    .select("id")
    .single();

  if (productError || !product) {
    if (productError?.code === "23505" && input.client_request_id) {
      const { data: existing } = await supabase
        .from("products")
        .select("id")
        .eq("client_request_id", input.client_request_id)
        .maybeSingle();
      if (existing) {
        return { success: true, productId: existing.id, duplicate: true };
      }
    }
    return { error: productError?.message ?? "No se pudo crear el producto" };
  }

  const variantsToInsert = parsed.data.variants.map((v) => ({
    product_id: product.id,
    sku: v.sku,
    barcode: v.barcode ?? null,
    size: v.size ?? null,
    color: v.color ?? null,
    price: v.price,
    cost: v.cost,
    stock: v.stock,
    min_stock: v.min_stock,
  }));

  const { data: insertedVariants, error: variantError } = await supabase
    .from("product_variants")
    .insert(variantsToInsert)
    .select("id");

  if (variantError) {
    await supabase.from("products").delete().eq("id", product.id);
    if (variantError.code === "23505") {
      return { error: "El SKU ya existe. Usa uno diferente." };
    }
    return { error: variantError.message };
  }

  if (insertedVariants) {
    await Promise.all(
      insertedVariants.map((v) =>
        supabase
          .from("product_variants")
          .update({ qr_code: generateQRCode(v.id) })
          .eq("id", v.id)
      )
    );
  }

  revalidatePath("/productos");
  return { success: true, productId: product.id };
}

export async function updateProduct(id: string, input: ProductInput) {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();

  const { error: productError } = await supabase
    .from("products")
    .update({
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      brand: parsed.data.brand ?? null,
      category_id: parsed.data.category_id ?? null,
    })
    .eq("id", id);

  if (productError) return { error: productError.message };

  revalidatePath("/productos");
  return { success: true };
}

export async function archiveProduct(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ is_active: false })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/productos");
  return { success: true };
}

export async function reactivateProduct(id: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ is_active: true })
    .eq("id", id);

  if (error) return { error: error.message };
  revalidatePath("/productos");
  return { success: true };
}

export async function updateVariant(
  variantId: string,
  patch: {
    size?: string | null;
    color?: string | null;
    price: number;
    cost: number;
    stock: number;
    min_stock: number;
  }
) {
  const supabase = await createClient();

  const { data: variant } = await supabase
    .from("product_variants")
    .select("stock")
    .eq("id", variantId)
    .single();

  if (!variant) return { error: "Variante no encontrada" };

  const stockDiff = patch.stock - variant.stock;

  const { error } = await supabase
    .from("product_variants")
    .update({
      size: patch.size,
      color: patch.color,
      price: patch.price,
      cost: patch.cost,
      stock: patch.stock,
      min_stock: patch.min_stock,
    })
    .eq("id", variantId);

  if (error) return { error: error.message };

  // Registrar movimiento si cambió el stock
  if (stockDiff !== 0) {
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("inventory_movements").insert({
      variant_id: variantId,
      movement_type: "adjustment",
      quantity: stockDiff,
      previous_stock: variant.stock,
      new_stock: patch.stock,
      user_id: user?.id ?? null,
      reason: "Ajuste manual desde edición de producto",
    });
  }

  revalidatePath("/productos");
  return { success: true };
}

export async function addVariant(
  productId: string,
  input: {
    sku: string;
    barcode?: string;
    size?: string;
    color?: string;
    price: number;
    cost: number;
    stock: number;
    min_stock: number;
  }
) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("product_variants")
    .insert({
      product_id: productId,
      sku: input.sku,
      barcode: input.barcode ?? null,
      size: input.size ?? null,
      color: input.color ?? null,
      price: input.price,
      cost: input.cost,
      stock: input.stock,
      min_stock: input.min_stock,
    })
    .select("id")
    .single();

  if (error || !data) {
    if (error?.code === "23505") return { error: "El SKU ya existe" };
    return { error: error?.message ?? "No se pudo agregar la variante" };
  }

  await supabase
    .from("product_variants")
    .update({ qr_code: generateQRCode(data.id) })
    .eq("id", data.id);

  revalidatePath("/productos");
  return { success: true, variantId: data.id };
}

export async function deleteVariant(variantId: string) {
  const supabase = await createClient();

  const { count } = await supabase
    .from("sale_items")
    .select("id", { count: "exact", head: true })
    .eq("variant_id", variantId);

  if (count && count > 0) {
    return { error: "Esta variante tiene ventas registradas. Desactívala en lugar de eliminarla." };
  }

  const { error } = await supabase.from("product_variants").delete().eq("id", variantId);
  if (error) return { error: error.message };

  revalidatePath("/productos");
  return { success: true };
}

export async function toggleVariantActive(variantId: string, isActive: boolean): Promise<void> {
  const supabase = await createClient();
  await supabase
    .from("product_variants")
    .update({ is_active: !isActive })
    .eq("id", variantId);
  revalidatePath("/productos");
}
