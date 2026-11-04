import { createClient } from "@/lib/supabase/server";
import { ReportsClient } from "./reports-client";

export const dynamic = "force-dynamic";

type Range = "today" | "week" | "month" | "year";

export default async function ReportesPage() {
  const supabase = await createClient();

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfDay);
  startOfWeek.setDate(startOfDay.getDate() - startOfDay.getDay());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfYear = new Date(now.getFullYear(), 0, 1);

  const ranges: Record<Range, Date> = {
    today: startOfDay,
    week: startOfWeek,
    month: startOfMonth,
    year: startOfYear,
  };

  const [
    salesData,
    saleItemsData,
    productsData,
    variantsData,
    layawaysData,
    expensesData,
    categoriesData,
  ] = await Promise.all([
    supabase
      .from("sales")
      .select("id, total, subtotal, discount, created_at, status, cash_session_id")
      .eq("status", "completed"),
    supabase
      .from("sale_items")
      .select("sale_id, variant_id, sku, product_name, quantity, unit_price, unit_cost, line_total"),
    supabase
      .from("products")
      .select("id, name, category_id, categories (name)")
      .eq("is_active", true),
    supabase
      .from("product_variants")
      .select("id, product_id, sku, stock, min_stock, is_active")
      .eq("is_active", true),
    supabase
      .from("layaways")
      .select("id, balance, status")
      .eq("status", "active"),
    supabase
      .from("expenses")
      .select("*")
      .gte("date", startOfYear.toISOString().slice(0, 10))
      .order("date", { ascending: false }),
    supabase
      .from("categories")
      .select("id, name")
      .order("name"),
  ]);

  // Normalizar products: categories es array → primer elemento o null
  const products = (productsData.data ?? []).map((p: any) => ({
    id: p.id,
    name: p.name,
    category_id: p.category_id,
    categories: Array.isArray(p.categories)
      ? p.categories[0] ?? null
      : p.categories ?? null,
  }));

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
            Reportes
          </h1>
          <p className="text-sm text-[#82786E] mt-1">
            Ventas, ganancias, productos top y gastos del negocio
          </p>
        </div>

        <ReportsClient
          sales={salesData.data ?? []}
          saleItems={saleItemsData.data ?? []}
          products={products}
          variants={variantsData.data ?? []}
          activeLayaways={layawaysData.data ?? []}
          expenses={expensesData.data ?? []}
          categories={categoriesData.data ?? []}
          ranges={
            Object.fromEntries(
              Object.entries(ranges).map(([k, v]) => [k, v.toISOString()])
            ) as any
          }
        />
      </div>
    </div>
  );
}
