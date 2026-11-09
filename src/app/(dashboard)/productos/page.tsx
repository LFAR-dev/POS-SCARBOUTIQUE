import { createClient } from "@/lib/supabase/server";
import { ProductsClient } from "./products-client";

export const dynamic = "force-dynamic";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string }>;
}) {
  const { categoria } = await searchParams;
  const supabase = await createClient();

  let productsQuery = supabase
    .from("products")
    .select(`
      id, category_id, name, description, brand, is_active, created_at,
      categories (id, name),
      product_variants (id, product_id, sku, barcode, size, color, price, cost, stock, min_stock, qr_code, is_active),
      product_images (id, storage_path, is_primary, display_order)
    `)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (categoria) {
    productsQuery = productsQuery.eq("category_id", categoria);
  }

  const [{ data: products }, { data: categories }] = await Promise.all([
    productsQuery,
    supabase
      .from("categories")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),
  ]);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Productos
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Catálogo completo con variantes y stock
          </p>
        </div>

        <ProductsClient
          products={(products ?? []) as any}
          categories={categories ?? []}
          activeCategoryId={categoria ?? null}
        />
      </div>
    </div>
  );
}
