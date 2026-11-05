import { createClient } from "@/lib/supabase/server";
import { PosClient } from "./pos-client";

export const dynamic = "force-dynamic";

export default async function PosPage() {
  const supabase = await createClient();

  const [{ data: variants }, { data: settings }] = await Promise.all([
    supabase
      .from("product_variants")
      .select(`
        id, product_id, sku, barcode, size, color, price, cost, stock, qr_code, is_active,
        products!inner (id, name, is_active, category_id,
          categories (id, name),
          product_images (storage_path, is_primary)
        )
      `)
      .eq("is_active", true)
      .eq("products.is_active", true)
      .gt("stock", 0)
      .order("sku"),
    supabase.from("business_settings").select("*").eq("id", 1).single(),
  ]);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Punto de venta
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Escanea o busca productos para comenzar
          </p>
        </div>

        <PosClient
          variants={(variants ?? []) as any}
          settings={settings}
        />
      </div>
    </div>
  );
}
