"use client";
import { generateReportDocx, downloadDocx } from "@/lib/report-docx";

import { useState, useEffect, useMemo } from "react";
import {
  TrendingUp,
  DollarSign,
  ShoppingBag,
  CreditCard,
  Download,
  FileText,
  Loader2,
  Receipt,
  ChevronDown,
  ChevronRight,
  Package,
  Bookmark,
  Calendar,
} from "lucide-react";
import {
  getSalesInRange,
  getCreditPaymentsInRange,
  getLayawayPaymentsInRange,
  getExpensesInRange,
} from "./report-actions";

type Category = { id: string; name: string };
type RangePreset = "today" | "week" | "month" | "year" | "custom";

const METHOD_LABELS: Record<string, string> = {
  cash: "Efectivo",
  card: "Tarjeta",
  transfer: "Transferencia",
  other: "Otro",
};

function getRange(preset: RangePreset): { from: string; to: string } {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  if (preset === "today") return { from: today, to: today };

  if (preset === "week") {
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay());
    return { from: start.toISOString().slice(0, 10), to: today };
  }

  if (preset === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: start.toISOString().slice(0, 10), to: today };
  }

  if (preset === "year") {
    const start = new Date(now.getFullYear(), 0, 1);
    return { from: start.toISOString().slice(0, 10), to: today };
  }

  return { from: today, to: today };
}

export function ReportsClient({ categories }: { categories: Category[] }) {
  const [preset, setPreset] = useState<RangePreset>("today");
  const [from, setFrom] = useState(getRange("today").from);
  const [to, setTo] = useState(getRange("today").to);
  const [paymentMethod, setPaymentMethod] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, paymentMethod, categoryId]);

  function handlePreset(p: RangePreset) {
    setPreset(p);
    if (p !== "custom") {
      const r = getRange(p);
      setFrom(r.from);
      setTo(r.to);
    }
  }

  async function loadData() {
    setLoading(true);
    try {
      const [salesData, creditPayments, layawayPayments, expenses] =
        await Promise.all([
          getSalesInRange({
            from,
            to,
            paymentMethod: paymentMethod || null,
            categoryId: categoryId || null,
          }),
          getCreditPaymentsInRange(from, to),
          getLayawayPaymentsInRange(from, to),
          getExpensesInRange(from, to),
        ]);

      const totalCost = (salesData.items ?? []).reduce(
        (s: number, i: any) => s + Number(i.unit_cost) * i.quantity,
        0
      );

      const grossProfit = salesData.totals.sales - totalCost;
      const expensesTotal = (expenses ?? []).reduce((s, e) => s + Number(e.amount), 0);
      const netProfit = grossProfit - expensesTotal;

      const creditTotal = (creditPayments ?? []).reduce((s, p) => s + Number(p.amount), 0);
      const layawayTotal = (layawayPayments ?? []).reduce((s, p) => s + Number(p.amount), 0);

      const productMap = new Map<string, { name: string; qty: number; total: number }>();
      (salesData.items ?? []).forEach((it: any) => {
        const existing = productMap.get(it.sku) ?? { name: it.product_name, qty: 0, total: 0 };
        productMap.set(it.sku, {
          name: it.product_name,
          qty: existing.qty + it.quantity,
          total: existing.total + Number(it.line_total),
        });
      });
      const topProducts = Array.from(productMap.values())
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 8);

      setData({
        totals: salesData.totals,
        totalCost,
        grossProfit,
        expensesTotal,
        netProfit,
        creditTotal,
        layawayTotal,
        totalCollected: salesData.totals.total + creditTotal + layawayTotal,
        saleCount: salesData.sales.length,
        topProducts,
        expenses,
        sales: salesData.sales,
        creditPayments,
        layawayPayments,
        items: salesData.items,
      });
    } finally {
      setLoading(false);
    }
  }

  function handleExportCSV() {
    if (!data) return;

    const lines: string[] = [];
    lines.push(`REPORTE SCARLETT BOUTIQUE`);
    lines.push(`Periodo: ${from} al ${to}`);
    lines.push(`Generado: ${new Date().toLocaleString("es-MX")}`);
    lines.push("");

    lines.push("=== RESUMEN FINANCIERO ===");
    lines.push(`Concepto,Monto`);
    lines.push(`Ventas netas,${data.totals.sales.toFixed(2)}`);
    lines.push(`Costo de mercancia,${data.totalCost.toFixed(2)}`);
    lines.push(`Ganancia bruta,${data.grossProfit.toFixed(2)}`);
    lines.push(`Gastos,${data.expensesTotal.toFixed(2)}`);
    lines.push(`Utilidad neta,${data.netProfit.toFixed(2)}`);
    lines.push("");

    lines.push("=== COBROS POR METODO ===");
    lines.push(`Metodo,Monto`);
    lines.push(`Efectivo,${data.totals.cash.toFixed(2)}`);
    lines.push(`Tarjeta,${data.totals.card.toFixed(2)}`);
    lines.push(`Transferencia,${data.totals.transfer.toFixed(2)}`);
    lines.push(`Otro,${data.totals.other.toFixed(2)}`);
    lines.push(`Total cobrado ventas,${data.totals.total.toFixed(2)}`);
    lines.push(`Abonos credito,${data.creditTotal.toFixed(2)}`);
    lines.push(`Abonos apartados,${data.layawayTotal.toFixed(2)}`);
    lines.push(`Cobros totales,${data.totalCollected.toFixed(2)}`);
    lines.push("");

    lines.push("=== VENTAS DETALLADAS ===");
    lines.push(`Folio,Fecha,Producto,Talla/Color,SKU,Cantidad,Precio Unitario,Importe,Metodo de Pago`);
    (data.sales ?? []).forEach((sale: any) => {
      const date = new Date(sale.created_at).toLocaleString("es-MX");
      (sale.items ?? []).forEach((it: any) => {
        const methods = (sale.payments ?? [])
          .map((p: any) => METHOD_LABELS[p.method] ?? p.method)
          .join(" + ");
        lines.push(
          [
            sale.folio ?? "",
            date,
            `"${it.product_name}"`,
            `"${it.variant_description ?? ""}"`,
            it.sku ?? "",
            it.quantity,
            Number(it.unit_price).toFixed(2),
            Number(it.line_total).toFixed(2),
            `"${methods}"`,
          ].join(",")
        );
      });
    });
    lines.push("");

    if ((data.creditPayments ?? []).length > 0) {
      lines.push("=== ABONOS A CREDITOS ===");
      lines.push(`Fecha,Cliente,Folio credito,Monto,Metodo,Referencia`);
      (data.creditPayments ?? []).forEach((p: any) => {
        lines.push(
          [
            new Date(p.created_at).toLocaleString("es-MX"),
            `"${p.credits?.customer_name ?? ""}"`,
            p.credits?.folio ?? "",
            Number(p.amount).toFixed(2),
            METHOD_LABELS[p.method] ?? p.method,
            p.reference ?? "",
          ].join(",")
        );
      });
      lines.push("");
    }

    if ((data.layawayPayments ?? []).length > 0) {
      lines.push("=== ABONOS A APARTADOS ===");
      lines.push(`Fecha,Cliente,Folio apartado,Monto,Metodo,Referencia`);
      (data.layawayPayments ?? []).forEach((p: any) => {
        lines.push(
          [
            new Date(p.created_at).toLocaleString("es-MX"),
            `"${p.layaways?.customer_name ?? ""}"`,
            p.layaways?.folio ?? "",
            Number(p.amount).toFixed(2),
            METHOD_LABELS[p.method] ?? p.method,
            p.reference ?? "",
          ].join(",")
        );
      });
      lines.push("");
    }

    if ((data.expenses ?? []).length > 0) {
      lines.push("=== GASTOS ===");
      lines.push(`Fecha,Concepto,Monto,Metodo`);
      (data.expenses ?? []).forEach((e: any) => {
        lines.push(
          [
            e.date,
            `"${e.concept}"`,
            Number(e.amount).toFixed(2),
            METHOD_LABELS[e.method] ?? e.method ?? "",
          ].join(",")
        );
      });
      lines.push("");
    }

    lines.push("=== PRODUCTOS MAS VENDIDOS ===");
    lines.push(`Producto,Cantidad,Total`);
    (data.topProducts ?? []).forEach((p: any) => {
      lines.push([`"${p.name}"`, p.qty, p.total.toFixed(2)].join(","));
    });

    const csv = lines.join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `reporte-${from}-${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleExportWord() {
    if (!data) return;
    const blob = await generateReportDocx({
      business: {
        name: "Scarlett Boutique My Style",
        tagline: "My Style",
      },
      period: { from, to },
      generatedAt: new Date().toLocaleString("es-MX"),
      totals: data.totals,
      totalCost: data.totalCost,
      grossProfit: data.grossProfit,
      expensesTotal: data.expensesTotal,
      netProfit: data.netProfit,
      creditTotal: data.creditTotal,
      layawayTotal: data.layawayTotal,
      totalCollected: data.totalCollected,
      saleCount: data.saleCount,
      topProducts: data.topProducts,
      sales: data.sales ?? [],
      creditPayments: data.creditPayments ?? [],
      layawayPayments: data.layawayPayments ?? [],
      expenses: data.expenses ?? [],
    });
    downloadDocx(blob, `reporte-${from}-${to}.docx`);
  }

  return (
    <div className="space-y-6">
      {/* Filtros */}
      <div className="bg-white rounded-2xl border border-[#E8DFD3] p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="flex gap-1 p-1 bg-[#F0EBE3] rounded-lg flex-wrap">
            {[
              { v: "today", l: "Hoy" },
              { v: "week", l: "Semana" },
              { v: "month", l: "Mes" },
              { v: "year", l: "Año" },
              { v: "custom", l: "Personalizado" },
            ].map((r) => (
              <button
                key={r.v}
                onClick={() => handlePreset(r.v as RangePreset)}
                className={`h-9 px-3 rounded-md text-xs font-medium transition-all ${
                  preset === r.v
                    ? "bg-white text-[#292725] shadow-sm"
                    : "text-[#82786E] hover:text-[#292725]"
                }`}
              >
                {r.l}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleExportWord}
              disabled={!data || loading}
              className="inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-xs font-medium transition-colors disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              Descargar Word
            </button>
            <button
              onClick={handleExportCSV}
              disabled={!data || loading}
              className="inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-[#292725] hover:bg-[#3a3735] text-white text-xs font-medium transition-colors disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Desde
            </label>
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPreset("custom");
              }}
              className="w-full h-10 px-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Hasta
            </label>
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPreset("custom");
              }}
              className="w-full h-10 px-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Método
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            >
              <option value="">Todos</option>
              <option value="cash">Efectivo</option>
              <option value="card">Tarjeta</option>
              <option value="transfer">Transferencia</option>
              <option value="other">Otro</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Categoría
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            >
              <option value="">Todas</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-16">
          <Loader2 className="w-8 h-8 text-[#B69A67] animate-spin mx-auto" />
        </div>
      ) : !data || data.saleCount === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#E8DFD3]">
          <Receipt className="w-8 h-8 text-[#C8BCAF] mx-auto mb-3" />
          <p className="text-sm text-[#82786E]">No hay ventas en este rango</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi
              icon={TrendingUp}
              label="Ventas"
              value={`$${data.totals.sales.toFixed(2)}`}
              sub={`${data.saleCount} ${data.saleCount === 1 ? "venta" : "ventas"}`}
            />
            <Kpi
              icon={DollarSign}
              label="Cobros totales"
              value={`$${data.totalCollected.toFixed(2)}`}
              sub={`Ventas + abonos`}
            />
            <Kpi
              icon={ShoppingBag}
              label="Ganancia bruta"
              value={`$${data.grossProfit.toFixed(2)}`}
              sub={`Ventas - costo`}
            />
            <Kpi
              icon={CreditCard}
              label="Utilidad neta"
              value={`$${data.netProfit.toFixed(2)}`}
              sub={`Bruta - gastos`}
              highlight={data.netProfit >= 0}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
              <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-4">
                Cobros por método
              </h3>
              <div className="space-y-2.5">
                <Row label="Efectivo" value={data.totals.cash} />
                <Row label="Tarjeta" value={data.totals.card} />
                <Row label="Transferencia" value={data.totals.transfer} />
                <Row label="Otro" value={data.totals.other} />
                <div className="h-px bg-[#E8DFD3] my-2" />
                <Row label="Ventas cobradas" value={data.totals.total} bold />
                <Row label="Abonos de crédito" value={data.creditTotal} />
                <Row label="Abonos de apartados" value={data.layawayTotal} />
                <div className="h-px bg-[#E8DFD3] my-2" />
                <Row label="Cobros totales" value={data.totalCollected} bold highlight />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
              <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-4">
                Resumen financiero
              </h3>
              <div className="space-y-2.5">
                <Row label="Ventas netas" value={data.totals.sales} />
                <Row label="Costo de mercancía" value={-data.totalCost} negative />
                <div className="h-px bg-[#E8DFD3] my-2" />
                <Row label="Ganancia bruta" value={data.grossProfit} bold />
                <Row label="Gastos" value={-data.expensesTotal} negative />
                <div className="h-px bg-[#E8DFD3] my-2" />
                <Row label="Utilidad neta" value={data.netProfit} bold highlight />
              </div>
            </div>
          </div>

          <TopProductsChart products={data.topProducts} />

          <SalesDetailList sales={data.sales ?? []} />

          {(data.creditPayments ?? []).length > 0 && (
            <PaymentsList
              title="Abonos a créditos"
              icon={CreditCard}
              payments={data.creditPayments}
              entityKey="credits"
            />
          )}

          {(data.layawayPayments ?? []).length > 0 && (
            <PaymentsList
              title="Abonos a apartados"
              icon={Bookmark}
              payments={data.layawayPayments}
              entityKey="layaways"
            />
          )}

          {(data.expenses ?? []).length > 0 && (
            <ExpensesList expenses={data.expenses} />
          )}
        </>
      )}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, sub, highlight }: any) {
  return (
    <div
      className={`p-4 rounded-xl border ${
        highlight ? "bg-[#7D8F6B]/10 border-[#7D8F6B]/30" : "bg-white border-[#E8DFD3]"
      }`}
    >
      <Icon className={`w-4 h-4 mb-2 ${highlight ? "text-[#7D8F6B]" : "text-[#82786E]"}`} />
      <p className="text-[10px] text-[#82786E] uppercase tracking-wider">{label}</p>
      <p className={`font-[family-name:var(--font-playfair)] text-xl mt-1 ${highlight ? "text-[#7D8F6B]" : "text-[#292725]"}`}>
        {value}
      </p>
      {sub && <p className="text-[10px] text-[#82786E] mt-0.5">{sub}</p>}
    </div>
  );
}

function Row({ label, value, bold, highlight, negative }: any) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className={bold ? "font-medium text-[#292725]" : "text-[#82786E]"}>{label}</span>
      <span className={`${bold ? "font-medium" : ""} ${highlight ? "text-[#7D8F6B]" : negative ? "text-[#C67B5C]" : "text-[#292725]"}`}>
        ${value.toFixed(2)}
      </span>
    </div>
  );
}

function TopProductsChart({ products }: { products: any[] }) {
  if (products.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
        <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-4">
          Productos más vendidos
        </h3>
        <p className="text-sm text-[#82786E] py-4 text-center">Sin productos vendidos</p>
      </div>
    );
  }

  const maxQty = products[0].qty;

  return (
    <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
      <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-4">
        Productos más vendidos
      </h3>
      <div className="space-y-3">
        {products.map((p: any, i: number) => (
          <div key={i} className="flex items-center gap-3">
            <div className="w-6 h-6 rounded-full bg-[#F0EBE3] flex items-center justify-center text-xs font-medium text-[#82786E] shrink-0">
              {i + 1}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between mb-1">
                <p className="text-sm font-medium text-[#292725] truncate">{p.name}</p>
                <p className="text-sm font-medium text-[#292725] shrink-0 ml-2">${p.total.toFixed(2)}</p>
              </div>
              <div className="h-2 bg-[#F0EBE3] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, (p.qty / maxQty) * 100)}%`,
                    background: "linear-gradient(90deg, #B69A67 0%, #D4BE94 100%)",
                  }}
                />
              </div>
              <p className="text-[10px] text-[#82786E] mt-0.5">{p.qty} vendidos</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SalesDetailList({ sales = [] }: { sales?: any[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
      <div className="flex items-center gap-2 mb-4">
        <Receipt className="w-4 h-4 text-[#82786E]" />
        <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
          Detalle de ventas ({sales.length})
        </h3>
      </div>

      <div className="space-y-2">
        {sales.map((sale) => {
          const isOpen = expanded === sale.id;
          const methods = (sale.payments ?? [])
            .map((p: any) => METHOD_LABELS[p.method] ?? p.method)
            .join(" + ");

          return (
            <div key={sale.id} className="border border-[#E8DFD3] rounded-lg overflow-hidden">
              <button
                onClick={() => setExpanded(isOpen ? null : sale.id)}
                className="w-full flex items-center justify-between p-3 hover:bg-[#F8F6F2] transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-[#82786E] shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#82786E] shrink-0" />
                  )}
                  <div className="text-left min-w-0">
                    <p className="text-sm font-medium text-[#292725]">{sale.folio}</p>
                    <p className="text-[10px] text-[#82786E]">
                      {new Date(sale.created_at).toLocaleString("es-MX")} · {methods}
                    </p>
                  </div>
                </div>
                <p className="text-sm font-medium text-[#B69A67] shrink-0 ml-2">
                  ${Number(sale.total).toFixed(2)}
                </p>
              </button>

              {isOpen && (
                <div className="px-3 pb-3 bg-[#F8F6F2] border-t border-[#E8DFD3]">
                  <div className="pt-3 space-y-2">
                    {(sale.items ?? []).map((it: any, i: number) => (
                      <div key={i} className="flex items-start justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-medium text-[#292725]">
                            {it.quantity}× {it.product_name}
                          </p>
                          <p className="text-[#82786E]">
                            {it.variant_description && `${it.variant_description} · `}
                            {it.sku} · ${Number(it.unit_price).toFixed(2)} c/u
                          </p>
                        </div>
                        <p className="text-[#292725] font-medium shrink-0">
                          ${Number(it.line_total).toFixed(2)}
                        </p>
                      </div>
                    ))}
                    <div className="pt-2 border-t border-[#E8DFD3] space-y-1">
                      {(sale.payments ?? []).map((p: any, i: number) => (
                        <div key={i} className="flex justify-between text-xs">
                          <span className="text-[#82786E]">
                            {METHOD_LABELS[p.method] ?? p.method}
                            {p.cash_received && ` (recibido $${Number(p.cash_received).toFixed(2)})`}
                          </span>
                          <span className="text-[#292725]">${Number(p.amount).toFixed(2)}</span>
                        </div>
                      ))}
                      {sale.payments?.some((p: any) => p.change_given) && (
                        <div className="flex justify-between text-xs">
                          <span className="text-[#82786E]">Cambio</span>
                          <span className="text-[#7D8F6B]">
                            ${Number(
                              sale.payments.reduce((s: number, p: any) => s + Number(p.change_given ?? 0), 0)
                            ).toFixed(2)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PaymentsList({
  title,
  icon: Icon,
  payments,
  entityKey,
}: {
  title: string;
  icon: any;
  payments: any[];
  entityKey: "credits" | "layaways";
}) {
  const total = payments.reduce((s, p) => s + Number(p.amount), 0);

  return (
    <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-[#82786E]" />
          <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
            {title}
          </h3>
        </div>
        <p className="font-[family-name:var(--font-playfair)] text-lg text-[#B69A67]">
          ${total.toFixed(2)}
        </p>
      </div>

      <div className="space-y-2">
        {payments.map((p) => {
          const entity = p[entityKey];
          return (
            <div key={p.id} className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8F6F2]">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[#292725] truncate">
                  {entity?.customer_name ?? "—"}
                </p>
                <p className="text-[10px] text-[#82786E]">
                  {entity?.folio} · {new Date(p.created_at).toLocaleString("es-MX")} ·{" "}
                  {METHOD_LABELS[p.method] ?? p.method}
                </p>
              </div>
              <p className="text-sm font-medium text-[#292725] shrink-0 ml-2">
                ${Number(p.amount).toFixed(2)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ExpensesList({ expenses }: { expenses: any[] }) {
  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-[#82786E]" />
          <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
            Gastos
          </h3>
        </div>
        <p className="font-[family-name:var(--font-playfair)] text-lg text-[#C67B5C]">
          ${total.toFixed(2)}
        </p>
      </div>

      <div className="space-y-2 max-h-64 overflow-y-auto">
        {expenses.map((e, i) => (
          <div key={i} className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8F6F2]">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#292725] truncate">{e.concept}</p>
              <p className="text-[10px] text-[#82786E]">
                {new Date(e.date).toLocaleDateString("es-MX")}
              </p>
            </div>
            <p className="text-sm font-medium text-[#C67B5C] shrink-0 ml-2">
              -${Number(e.amount).toFixed(2)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
