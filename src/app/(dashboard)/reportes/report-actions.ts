"use server";

import { createClient } from "@/lib/supabase/server";

type RangeParams = {
  from: string;
  to: string;
  paymentMethod?: string | null;
  categoryId?: string | null;
};

export async function getSalesInRange({
  from,
  to,
  paymentMethod,
  categoryId,
}: RangeParams) {
  const supabase = await createClient();

  const { data: sales } = await supabase
    .from("sales")
    .select("id, folio, total, subtotal, discount, created_at, status")
    .eq("status", "completed")
    .gte("created_at", `${from}T00:00:00`)
    .lte("created_at", `${to}T23:59:59`);

  if (!sales || sales.length === 0) {
    return {
      sales: [],
      totals: { sales: 0, cash: 0, card: 0, transfer: 0, other: 0, total: 0 },
      items: [],
      payments: [],
    };
  }

  const saleIds = sales.map((s) => s.id);

  const { data: items } = await supabase
    .from("sale_items")
    .select("sale_id, variant_id, sku, product_name, variant_description, quantity, unit_price, unit_cost, line_total")
    .in("sale_id", saleIds);

  const { data: payments } = await supabase
    .from("payments")
    .select("sale_id, amount, method, cash_received, change_given, created_at")
    .in("sale_id", saleIds);

  let filteredPayments = payments ?? [];
  if (paymentMethod) {
    filteredPayments = filteredPayments.filter((p) => p.method === paymentMethod);
  }

  let finalSales = sales;
  if (paymentMethod) {
    const validSaleIds = new Set(filteredPayments.map((p) => p.sale_id));
    finalSales = sales.filter((s) => validSaleIds.has(s.id));
  }

  let finalItems = items ?? [];
  if (categoryId) {
    const { data: productsInCat } = await supabase
      .from("products")
      .select("id")
      .eq("category_id", categoryId);

    const productIds = new Set((productsInCat ?? []).map((p) => p.id));

    if (productIds.size > 0) {
      const { data: variantsInCat } = await supabase
        .from("product_variants")
        .select("id")
        .in("product_id", Array.from(productIds));

      const variantIds = new Set((variantsInCat ?? []).map((v) => v.id));

      finalItems = finalItems.filter((i) => i.variant_id && variantIds.has(i.variant_id));

      const validSaleIdsFromCat = new Set(finalItems.map((i) => i.sale_id));
      finalSales = finalSales.filter((s) => validSaleIdsFromCat.has(s.id));
      filteredPayments = filteredPayments.filter((p) => validSaleIdsFromCat.has(p.sale_id));
    } else {
      finalItems = [];
      finalSales = [];
      filteredPayments = [];
    }
  }

  const totals = {
    sales: finalSales.reduce((s, x) => s + Number(x.total), 0),
    cash: filteredPayments.filter((p) => p.method === "cash").reduce((s, p) => s + Number(p.amount), 0),
    card: filteredPayments.filter((p) => p.method === "card").reduce((s, p) => s + Number(p.amount), 0),
    transfer: filteredPayments.filter((p) => p.method === "transfer").reduce((s, p) => s + Number(p.amount), 0),
    other: filteredPayments.filter((p) => p.method === "other").reduce((s, p) => s + Number(p.amount), 0),
    total: filteredPayments.reduce((s, p) => s + Number(p.amount), 0),
  };

  // Agrupar ventas con sus items y pagos
  const salesWithDetail = finalSales.map((s) => ({
    ...s,
    items: finalItems.filter((i) => i.sale_id === s.id),
    payments: filteredPayments.filter((p) => p.sale_id === s.id),
  }));

  return {
    sales: salesWithDetail,
    totals,
    items: finalItems,
    payments: filteredPayments,
  };
}

export async function getCreditPaymentsInRange(from: string, to: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("credit_payments")
    .select(`
      id, amount, method, reference, created_at,
      credits!inner (id, folio, customer_name, customer_phone)
    `)
    .gte("created_at", `${from}T00:00:00`)
    .lte("created_at", `${to}T23:59:59`)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function getLayawayPaymentsInRange(from: string, to: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("layaway_payments")
    .select(`
      id, amount, method, reference, created_at,
      layaways!inner (id, folio, customer_name, customer_phone)
    `)
    .gte("created_at", `${from}T00:00:00`)
    .lte("created_at", `${to}T23:59:59`)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function getExpensesInRange(from: string, to: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("expenses")
    .select("id, amount, category, date, concept, method")
    .gte("date", from)
    .lte("date", to)
    .order("date", { ascending: false });
  return data ?? [];
}
