import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { CustomerDetailClient } from "./customer-detail-client";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: customer } = await supabase
    .from("customers")
    .select("id, full_name, phone, email, notes")
    .eq("id", id)
    .single();

  if (!customer) notFound();

  const { data: credits } = await supabase
    .from("credits")
    .select(`
      id, folio, customer_id, customer_name, total, deposit, paid, balance,
      purchase_date, due_date, status, notes, created_at, paid_at,
      credit_items (product_name, variant_description, sku, quantity, unit_price, line_total, created_at),
      credit_payments (amount, method, reference, created_at)
    `)
    .eq("customer_id", id)
    .order("created_at", { ascending: false });

  const { data: layaways } = await supabase
    .from("layaways")
      .select(`
      id, folio, total, deposit, paid, balance, status, due_date, created_at,
      layaway_items (product_name, variant_description, sku, quantity, unit_price, line_total),
      layaway_payments (amount, method, reference, created_at)
    `)
    .eq("customer_id", id)
    .order("created_at", { ascending: false });

  const { data: variants } = await supabase
    .from("product_variants")
    .select(`
      id, product_id, sku, size, color, price, stock,
      products!inner (id, name, is_active,
        product_images (storage_path, is_primary)
      )
    `)
    .eq("is_active", true)
    .eq("products.is_active", true)
    .gt("stock", 0)
    .order("sku");

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-5xl mx-auto">
        <CustomerDetailClient
          customer={customer}
          initialCredits={(credits ?? []) as any}
          layaways={(layaways ?? []) as any}
          variants={(variants ?? []) as any}
        />
      </div>
    </div>
  );
}
