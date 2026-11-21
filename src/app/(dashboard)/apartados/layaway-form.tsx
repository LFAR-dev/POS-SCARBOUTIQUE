"use client";

import { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Loader2,
  Check,
  Search,
  Plus,
  Minus,
  Trash2,
  Package,
  Calendar,
  ScanLine,
} from "lucide-react";
import { createLayaway } from "./actions";
import { QrScanner } from "../pos/qr-scanner";

type Customer = { id: string; full_name: string; phone: string | null };

type Variant = {
  id: string;
  product_id: string;
  sku: string;
  size: string | null;
  color: string | null;
  price: number;
  stock: number;
  qr_code: string | null;
  barcode: string | null;
  products: {
    id: string;
    name: string;
    product_images: { storage_path: string; is_primary: boolean }[];
  };
};

type LineItem = {
  variantId: string;
  productName: string;
  variantDescription: string;
  sku: string;
  price: number;
  stock: number;
  quantity: number;
  imageUrl?: string;
};

type Props = {
  customers: Customer[];
  variants: Variant[];
  onClose: () => void;
};

export function LayawayForm({ customers, variants, onClose }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [clientRequestId] = useState(() => "AP-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6));

  const [customerId, setCustomerId] = useState<string>("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [items, setItems] = useState<LineItem[]>([]);
  const [search, setSearch] = useState("");
  const [showScanner, setShowScanner] = useState(false);
  const [deposit, setDeposit] = useState<string>("");
  const [method, setMethod] = useState<"cash" | "card" | "transfer">("cash");
  const [discount, setDiscount] = useState<string>("0");
  const [dueDate, setDueDate] = useState<string>("");
  const [notes, setNotes] = useState("");

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return [];
    return variants
      .filter(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          v.products.name.toLowerCase().includes(q) ||
          v.size?.toLowerCase().includes(q) ||
          v.color?.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [search, variants]);

  function addVariant(v: Variant) {
    if (items.find((i) => i.variantId === v.id)) return;
    const img = v.products.product_images.find((i) => i.is_primary) ?? v.products.product_images[0];
    setItems([
      ...items,
      {
        variantId: v.id,
        productName: v.products.name,
        variantDescription: [v.size, v.color].filter(Boolean).join(" / "),
        sku: v.sku,
        price: v.price,
        stock: v.stock,
        quantity: 1,
        imageUrl: img?.storage_path,
      },
    ]);
    setSearch("");
  }

  function handleScan(code: string) {
    setShowScanner(false);
    const cleaned = code.replace(/^SB:VAR:/, "");
    const found = variants.find(
      (v) =>
        v.qr_code === code ||
        v.qr_code?.endsWith(cleaned) ||
        v.id === cleaned ||
        v.barcode === code ||
        v.sku === code
    );
    if (found) addVariant(found);
  }

  function updateQty(variantId: string, delta: number) {
    setItems((prev) =>
      prev.map((i) =>
        i.variantId === variantId
          ? { ...i, quantity: Math.max(1, Math.min(i.quantity + delta, i.stock)) }
          : i
      )
    );
  }

  function removeItem(variantId: string) {
    setItems((prev) => prev.filter((i) => i.variantId !== variantId));
  }

  function handleCustomerSelect(id: string) {
    setCustomerId(id);
    const c = customers.find((x) => x.id === id);
    setCustomerName(c?.full_name ?? "");
    setCustomerPhone(c?.phone ?? "");
  }

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const discountNum = parseFloat(discount) || 0;
  const total = Math.max(0, subtotal - discountNum);
  const depositNum = parseFloat(deposit) || 0;
  const balance = Math.max(0, total - depositNum);

  function handleSubmit() {
    setError(null);
    if (!customerName.trim()) return setError("Escribe el nombre de la clienta");
    if (items.length === 0) return setError("Agrega al menos un producto");
    if (depositNum > total) return setError("El anticipo no puede ser mayor al total");

    startTransition(async () => {
      const result = await createLayaway({
        customer_id: customerId || null,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim() || null,
        items: items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
        deposit_amount: depositNum,
        deposit_method: method,
        discount: discountNum,
        due_date: dueDate || null,
        notes: notes.trim() || null,
        idempotency_key: clientRequestId,
      });

      if (result.error) setError(result.error);
      else {
        router.refresh();
        onClose();
      }
    });
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-[#292725]/50 backdrop-blur-sm overflow-y-auto"
        onClick={onClose}
      >
        <div className="min-h-full flex items-start sm:items-center justify-center p-0 sm:p-4">
          <div
            className="w-full sm:max-w-2xl bg-white sm:rounded-2xl shadow-2xl border border-[#E8DFD3] flex flex-col max-h-dvh sm:max-h-[90dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between p-4 sm:p-5 border-b border-[#E8DFD3] shrink-0">
              <div>
                <h3 className="font-[family-name:var(--font-playfair)] text-lg sm:text-xl text-[#292725]">
                  Nuevo apartado
                </h3>
                <p className="text-xs text-[#82786E] mt-0.5">
                  Reserva productos con anticipo
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#82786E] hover:bg-[#F0EBE3]"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
              {/* Datos de la clienta */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                    Clienta registrada o nueva
                  </label>
                  <select
                    value={customerId}
                    onChange={(e) => handleCustomerSelect(e.target.value)}
                    className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                  >
                    <option value="">+ Nueva clienta (se guardará en Clientes)</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.full_name}
                        {c.phone ? ` · ${c.phone}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                      Nombre *
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => { setCustomerName(e.target.value); setCustomerId(""); }}
                      placeholder="Nombre completo"
                      className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                      Teléfono
                    </label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="10 dígitos, opcional"
                      maxLength={30}
                      className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[#82786E]">
                  Si no está en el catálogo, escribe su nombre y teléfono: el perfil se registrará automáticamente al crear el apartado.
                </p>
              </div>

              <div className="h-px bg-[#E8DFD3]" />

              {/* Productos */}
              <div>
                <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                  Productos a apartar
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#82786E]" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar por nombre, SKU, color..."
                      className="w-full h-11 pl-10 pr-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowScanner(true)}
                    className="h-11 px-4 rounded-lg bg-[#292725] hover:bg-[#3a3735] text-white text-sm font-medium transition-colors inline-flex items-center gap-2 shrink-0"
                  >
                    <ScanLine className="w-4 h-4" />
                    <span className="hidden sm:inline">Escanear</span>
                  </button>
                </div>

                {search && (
                  <div className="mt-2 space-y-1 max-h-48 overflow-y-auto rounded-lg border border-[#E8DFD3] bg-white">
                    {filtered.length === 0 ? (
                      <p className="p-3 text-xs text-[#82786E]">Sin resultados</p>
                    ) : (
                      filtered.map((v) => (
                        <button
                          key={v.id}
                          onClick={() => addVariant(v)}
                          className="w-full flex items-center justify-between p-2.5 hover:bg-[#F8F6F2] text-left"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#292725] truncate">
                              {v.products.name}
                            </p>
                            <p className="text-[10px] text-[#82786E] truncate">
                              {[v.size, v.color].filter(Boolean).join(" / ") || v.sku}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 ml-2">
                            <span className="text-sm text-[#B69A67] font-medium">
                              ${v.price.toFixed(2)}
                            </span>
                            <Plus className="w-4 h-4 text-[#82786E]" />
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}

                {items.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {items.map((i) => (
                      <div
                        key={i.variantId}
                        className="flex items-center gap-3 p-2.5 rounded-lg bg-[#F8F6F2] border border-[#E8DFD3]"
                      >
                        <div className="w-10 h-10 rounded bg-white overflow-hidden shrink-0">
                          {i.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={i.imageUrl}
                              alt={i.productName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Package className="w-4 h-4 text-[#C8BCAF]" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[#292725] truncate">
                            {i.productName}
                          </p>
                          <p className="text-[10px] text-[#82786E] truncate">
                            {i.variantDescription || i.sku}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 bg-white rounded-lg p-0.5 border border-[#E8DFD3]">
                          <button
                            onClick={() => updateQty(i.variantId, -1)}
                            className="w-6 h-6 rounded flex items-center justify-center text-[#82786E] hover:bg-[#F0EBE3]"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-medium">
                            {i.quantity}
                          </span>
                          <button
                            onClick={() => updateQty(i.variantId, 1)}
                            className="w-6 h-6 rounded flex items-center justify-center text-[#82786E] hover:bg-[#F0EBE3]"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          onClick={() => removeItem(i.variantId)}
                          className="p-1 rounded text-[#C67B5C] hover:bg-[#C67B5C]/10"
                          aria-label="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="h-px bg-[#E8DFD3]" />

              {/* Anticipo y fecha */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                    Anticipo
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#82786E]">$</span>
                    <input
                      type="number"
                      value={deposit}
                      onChange={(e) => setDeposit(e.target.value)}
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      className="w-full h-11 pl-7 pr-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                    Fecha límite
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#82786E]" />
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full h-11 pl-10 pr-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                  Método del anticipo
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["cash", "card", "transfer"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMethod(m)}
                      className={`h-10 rounded-lg border text-xs font-medium transition-colors ${
                        method === m
                          ? "border-[#B69A67] bg-[#B69A67]/10 text-[#B69A67]"
                          : "border-[#E8DFD3] text-[#82786E] hover:bg-[#F0EBE3]"
                      }`}
                    >
                      {m === "cash" ? "Efectivo" : m === "card" ? "Tarjeta" : "Transferencia"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                  Descuento (opcional)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#82786E]">$</span>
                  <input
                    type="number"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    min="0"
                    step="0.01"
                    className="w-full h-11 pl-7 pr-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                  Notas
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Ej: Pasa a recoger el viernes"
                  className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
                />
              </div>

              {items.length > 0 && (
                <div className="p-4 rounded-lg bg-[#F0EBE3] space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#82786E]">Subtotal</span>
                    <span className="text-[#292725]">${subtotal.toFixed(2)}</span>
                  </div>
                  {discountNum > 0 && (
                    <div className="flex justify-between text-[#C67B5C]">
                      <span>Descuento</span>
                      <span>-${discountNum.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-medium">
                    <span className="text-[#292725]">Total</span>
                    <span className="text-[#292725]">${total.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#82786E]">
                    <span>Anticipo</span>
                    <span>-${depositNum.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-[#C8BCAF]">
                    <span className="font-medium text-[#292725]">Saldo pendiente</span>
                    <span className="font-[family-name:var(--font-playfair)] text-lg text-[#B69A67]">
                      ${balance.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
                  {error}
                </div>
              )}
            </div>

            <div className="p-4 sm:p-5 border-t border-[#E8DFD3] flex gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={isPending}
                className="flex-1 h-11 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isPending}
                className="flex-1 h-11 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Crear apartado
              </button>
            </div>
          </div>
        </div>
      </div>

      {showScanner && (
        <QrScanner onScan={handleScan} onClose={() => setShowScanner(false)} />
      )}
    </>
  );
}
