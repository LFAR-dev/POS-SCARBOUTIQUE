import { createClient } from "@/lib/supabase/server";
import { LayawaysClient } from "./layaways-client";

export const dynamic = "force-dynamic";

export default async function ApartadosPage() {
  const supabase = await createClient();

  const [{ data: layaways }, { data: customers }, { data: variants }] =
    await Promise.all([
      supabase
        .from("layaways")
        .select(`
          id, folio, customer_id, customer_name, customer_phone,
          subtotal, discount, total, deposit, paid, balance,
          due_date, status, notes, created_at,
          layaway_items (id, variant_id, product_name, variant_description, sku, quantity, unit_price, line_total, created_at),
          layaway_payments (amount, method, created_at),
          layaway_item_exchanges (id, old_product_name, new_product_name, quantity, old_unit_price, new_unit_price, reason, created_at)
        `)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("customers")
        .select("id, full_name, phone")
        .eq("is_active", true)
        .order("full_name"),
      supabase
        .from("product_variants")
        .select(`
          id, product_id, sku, barcode, size, color, price, stock,
          products!inner (id, name, is_active,
            product_images (storage_path, is_primary)
          )
        `)
        .eq("is_active", true)
        .eq("products.is_active", true)
        .gt("stock", 0)
        .order("sku"),
    ]);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Apartados
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Reserva prendas con anticipo y lleva el saldo pendiente
          </p>
        </div>

        <LayawaysClient
          initial={layaways ?? []}
          customers={customers ?? []}
          variants={(variants ?? []) as any}
        />
      </div>
    </div>
  );
}
