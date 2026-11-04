"use client";

import { useState, useMemo, useTransition } from "react";
import {
  TrendingUp,
  DollarSign,
  ShoppingBag,
  Receipt,
  Package,
  AlertTriangle,
  Plus,
  Trash2,
  Loader2,
  X,
  Check,
  Bookmark,
} from "lucide-react";
import { createExpense, deleteExpense } from "./expense-actions";

type Range = "today" | "week" | "month" | "year";

type Sale = { id: string; total: number; subtotal: number; discount: number; created_at: string; status: string };
type SaleItem = { sale_id: string; variant_id: string | null; sku: string; product_name: string; quantity: number; unit_price: number; unit_cost: number; line_total: number };
type Product = { id: string; name: string; category_id: string | null; categories: { name: string } | null };
type Variant = { id: string; product_id: string; sku: string; stock: number; min_stock: number };
type Layaway = { id: string; balance: number; status: string };
type Expense = { id: string; concept: string; category: string; amount: number; method: string; date: string; notes: string | null };
type Category = { id: string; name: string };

type Props = {
  sales: Sale[];
  saleItems: SaleItem[];
  products: Product[];
  variants: Variant[];
  activeLayaways: Layaway[];
  expenses: Expense[];
  categories: Category[];
  ranges: Record<Range, string>;
};

const EXPENSE_CATEGORIES: Record<string, string> = {
  rent: "Renta",
  utilities: "Servicios",
  supplies: "Insumos",
  salary: "Sueldos",
  maintenance: "Mantenimiento",
  other: "Otros",
};

export function ReportsClient({ sales, saleItems, products, variants, activeLayaways, expenses, categories, ranges }: Props) {
  const [range, setRange] = useState<Range>("today");
  const [showExpenseForm, setShowExpenseForm] = useState(false);

  const startDate = new Date(ranges[range]);

  const metrics = useMemo(() => {
    const filteredSales = sales.filter((s) => new Date(s.created_at) >= startDate);
    const filteredSaleIds = new Set(filteredSales.map((s) => s.id));
    const filteredItems = saleItems.filter((i) => filteredSaleIds.has(i.sale_id));

    const totalSales = filteredSales.reduce((s, x) => s + Number(x.total), 0);
    const totalCost = filteredItems.reduce((s, x) => s + Number(x.unit_cost) * x.quantity, 0);
    const grossProfit = totalSales - totalCost;
    const ticketAvg = filteredSales.length > 0 ? totalSales / filteredSales.length : 0;
    const unitsSold = filteredItems.reduce((s, x) => s + x.quantity, 0);

    // Top products
    const productSales = new Map<string, { name: string; qty: number; total: number }>();
    filteredItems.forEach((it) => {
      const existing = productSales.get(it.sku) ?? { name: it.product_name, qty: 0, total: 0 };
      productSales.set(it.sku, {
        name: it.product_name,
        qty: existing.qty + it.quantity,
        total: existing.total + Number(it.line_total),
      });
    });
    const topProducts = Array.from(productSales.entries())
      .map(([sku, data]) => ({ sku, ...data }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    // Sales by category
    const productMap = new Map(products.map((p) => [p.id, p]));
    const variantMap = new Map(variants.map((v) => [v.id, v]));
    const categorySales = new Map<string, number>();
    filteredItems.forEach((it) => {
      if (!it.variant_id) return;
      const variant = variantMap.get(it.variant_id);
      if (!variant) return;
      const product = productMap.get(variant.product_id);
      if (!product) return;
      const catName = product.categories?.name ?? "Sin categoría";
      categorySales.set(catName, (categorySales.get(catName) ?? 0) + Number(it.line_total));
    });
    const salesByCategory = Array.from(categorySales.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    // Low stock
    const lowStock = variants
      .filter((v) => v.stock <= v.min_stock)
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 8);

    // Pending balance
    const pendingBalance = activeLayaways.reduce((s, l) => s + Number(l.balance), 0);

    return {
      totalSales,
      grossProfit,
      ticketAvg,
      unitsSold,
      saleCount: filteredSales.length,
      topProducts,
      salesByCategory,
      lowStock,
      pendingBalance,
    };
  }, [sales, saleItems, products, variants, activeLayaways, startDate]);

  const expensesTotal = expenses.reduce((s, x) => s + Number(x.amount), 0);
  const netProfit = metrics.grossProfit - expensesTotal;

  return (
    <div className="space-y-6">
      {/* Period selector */}
      <div className="flex gap-1 p-1 bg-[#F0EBE3] rounded-lg w-fit">
        {[
          { v: "today", l: "Hoy" },
          { v: "week", l: "Semana" },
          { v: "month", l: "Mes" },
          { v: "year", l: "Año" },
        ].map((r) => (
          <button
            key={r.v}
            onClick={() => setRange(r.v as Range)}
            className={`h-9 px-4 rounded-md text-sm font-medium transition-all ${
              range === r.v
                ? "bg-white text-[#292725] shadow-sm"
                : "text-[#82786E] hover:text-[#292725]"
            }`}
          >
            {r.l}
          </button>
        ))}
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard icon={TrendingUp} label="Ventas" value={`$${metrics.totalSales.toFixed(2)}`} sub={`${metrics.saleCount} ${metrics.saleCount === 1 ? "venta" : "ventas"}`} />
        <KpiCard icon={DollarSign} label="Ganancia bruta" value={`$${metrics.grossProfit.toFixed(2)}`} sub="Ventas - costo" />
        <KpiCard icon={ShoppingBag} label="Ticket promedio" value={`$${metrics.ticketAvg.toFixed(2)}`} sub={`${metrics.unitsSold} ${metrics.unitsSold === 1 ? "unidad" : "unidades"}`} />
        <KpiCard icon={Bookmark} label="Por cobrar" value={`$${metrics.pendingBalance.toFixed(2)}`} sub="Apartados activos" highlight />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Top products */}
        <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
          <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-4">
            Productos más vendidos
          </h3>
          {metrics.topProducts.length === 0 ? (
            <p className="text-sm text-[#82786E] py-8 text-center">
              Aún no hay ventas en este periodo
            </p>
          ) : (
            <div className="space-y-3">
              {metrics.topProducts.map((p, i) => (
                <div key={p.sku} className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-[#F0EBE3] flex items-center justify-center text-xs font-medium text-[#82786E] shrink-0">
                    {i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#292725] truncate">{p.name}</p>
                    <div className="h-1 bg-[#F0EBE3] rounded-full mt-1 overflow-hidden">
                      <div
                        className="h-full bg-[#B69A67] rounded-full"
                        style={{ width: `${Math.min(100, (p.qty / metrics.topProducts[0].qty) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-medium text-[#292725]">${p.total.toFixed(2)}</p>
                    <p className="text-[10px] text-[#82786E]">{p.qty} uds</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sales by category */}
        <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
          <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-4">
            Ventas por categoría
          </h3>
          {metrics.salesByCategory.length === 0 ? (
            <p className="text-sm text-[#82786E] py-8 text-center">
              Aún no hay ventas en este periodo
            </p>
          ) : (
            <div className="space-y-3">
              {metrics.salesByCategory.map(([cat, total]) => (
                <div key={cat}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-[#292725]">{cat}</span>
                    <span className="text-sm font-medium text-[#292725]">
                      ${total.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#F0EBE3] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#7D8F6B] rounded-full"
                      style={{
                        width: `${Math.min(
                          100,
                          (total / metrics.salesByCategory[0][1]) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Low stock alert */}
      {metrics.lowStock.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-[#C67B5C]" />
            <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
              Inventario bajo
            </h3>
          </div>
          <div className="space-y-2">
            {metrics.lowStock.map((v) => {
              const product = products.find((p) => p.id === v.product_id);
              return (
                <div key={v.id} className="flex items-center justify-between text-sm">
                  <span className="text-[#292725] truncate">
                    {product?.name ?? "Producto"} · <span className="text-[#82786E] font-mono text-xs">{v.sku}</span>
                  </span>
                  <span className={`font-medium shrink-0 ml-2 ${v.stock === 0 ? "text-[#C67B5C]" : "text-[#B69A67]"}`}>
                    {v.stock} {v.stock === 1 ? "unidad" : "unidades"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Expenses */}
      <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
              Gastos
            </h3>
            <p className="text-xs text-[#82786E] mt-0.5">
              Total del año: ${expensesTotal.toFixed(2)}
            </p>
          </div>
          <button
            onClick={() => setShowExpenseForm(true)}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Registrar gasto
          </button>
        </div>

        {/* Utilidad neta */}
        <div className={`p-4 rounded-lg mb-4 ${netProfit >= 0 ? "bg-[#7D8F6B]/10 border border-[#7D8F6B]/30" : "bg-[#C67B5C]/10 border border-[#C67B5C]/30"}`}>
          <div className="flex items-center justify-between">
            <span className="text-sm text-[#82786E]">Utilidad neta (bruta - gastos)</span>
            <span className={`font-[family-name:var(--font-playfair)] text-xl ${netProfit >= 0 ? "text-[#7D8F6B]" : "text-[#C67B5C]"}`}>
              ${netProfit.toFixed(2)}
            </span>
          </div>
        </div>

        {expenses.length === 0 ? (
          <p className="text-sm text-[#82786E] py-8 text-center">
            Aún no hay gastos registrados
          </p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {expenses.slice(0, 30).map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between p-3 rounded-lg bg-[#F8F6F2] border border-[#E8DFD3]"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#292725] truncate">{e.concept}</p>
                  <p className="text-[10px] text-[#82786E]">
                    {EXPENSE_CATEGORIES[e.category] ?? e.category} ·{" "}
                    {new Date(e.date).toLocaleDateString("es-MX")}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <span className="text-sm font-medium text-[#292725]">
                    ${Number(e.amount).toFixed(2)}
                  </span>
                  <DeleteExpenseButton id={e.id} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showExpenseForm && (
        <ExpenseFormModal onClose={() => setShowExpenseForm(false)} />
      )}
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, sub, highlight }: { icon: any; label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div className={`p-4 rounded-xl border ${highlight ? "bg-[#B69A67]/10 border-[#B69A67]/30" : "bg-white border-[#E8DFD3]"}`}>
      <Icon className={`w-4 h-4 mb-2 ${highlight ? "text-[#B69A67]" : "text-[#82786E]"}`} />
      <p className="text-[10px] text-[#82786E] uppercase tracking-wider">{label}</p>
      <p className={`font-[family-name:var(--font-playfair)] text-xl mt-1 ${highlight ? "text-[#B69A67]" : "text-[#292725]"}`}>
        {value}
      </p>
      {sub && <p className="text-[10px] text-[#82786E] mt-0.5">{sub}</p>}
    </div>
  );
}

function DeleteExpenseButton({ id }: { id: string }) {
  const [isPending, startTransition] = useTransition();
  return (
    <button
      onClick={() => {
        if (confirm("¿Eliminar este gasto?")) {
          startTransition(async () => {
            await deleteExpense(id);
          });
        }
      }}
      disabled={isPending}
      className="p-1.5 rounded text-[#82786E] hover:text-[#C67B5C] hover:bg-[#C67B5C]/10 disabled:opacity-50"
      aria-label="Eliminar gasto"
    >
      {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
    </button>
  );
}

function ExpenseFormModal({ onClose }: { onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await createExpense(formData);
      if (result?.error) setError(result.error);
      else onClose();
    });
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#292725]/40 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#E8DFD3] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#E8DFD3]">
          <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
            Nuevo gasto
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#82786E] hover:bg-[#F0EBE3]"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form action={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Concepto *
            </label>
            <input
              name="concept"
              type="text"
              required
              autoFocus
              placeholder="Ej: Renta de local"
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Categoría
              </label>
              <select
                name="category"
                className="w-full h-11 px-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              >
                {Object.entries(EXPENSE_CATEGORIES).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Monto *
              </label>
              <input
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="0.00"
                className="w-full h-11 px-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Método
              </label>
              <select
                name="method"
                className="w-full h-11 px-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              >
                <option value="cash">Efectivo</option>
                <option value="card">Tarjeta</option>
                <option value="transfer">Transferencia</option>
                <option value="other">Otro</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Fecha
              </label>
              <input
                name="date"
                type="date"
                required
                defaultValue={today}
                className="w-full h-11 px-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Notas
            </label>
            <textarea
              name="notes"
              rows={2}
              placeholder="Opcional"
              className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-10 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 h-10 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
