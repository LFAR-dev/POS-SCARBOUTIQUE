"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle, ArrowLeftRight, CheckCircle2, Loader2, Package,
  Search, ShieldCheck, X,
} from "lucide-react";
import { exchangeLayawayItem } from "./actions";

type LayawayItem = {
  id: string;
  variant_id: string | null;
  product_name: string;
  variant_description: string | null;
  sku: string;
  quantity: number;
  unit_price: number;
  line_total: number;
};

type LayawaySummary = {
  id: string;
  folio: string;
  customer_name: string;
  subtotal: number;
  discount: number;
  total: number;
  deposit: number;
  paid: number;
  balance: number;
  status: string;
  layaway_items: LayawayItem[];
};

type VariantOption = {
  id: string;
  product_id: string;
  sku: string;
  size: string | null;
  color: string | null;
  price: number;
  stock: number;
  products: { id: string; name: string };
};

type Props = {
  layaway: LayawaySummary;
  variants: VariantOption[];
  onClose: () => void;
};

const money = (amount: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" })
    .format(Number(amount) || 0);

const twoDecimals = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

export function LayawayExchangeModal({ layaway, variants, onClose }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [oldItemId, setOldItemId] = useState(layaway.layaway_items[0]?.id || "");
  const [quantity, setQuantity] = useState(1);
  const [newVariantId, setNewVariantId] = useState("");
  const [search, setSearch] = useState("");
  const [reason, setReason] = useState("Cambio solicitado por la clienta");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const requestKey = useRef<string | null>(null);

  const oldItem = layaway.layaway_items.find((item) => item.id === oldItemId);
  const newVariant = variants.find((variant) => variant.id === newVariantId);

  const available = useMemo(() => {
    const term = search.toLocaleLowerCase("es-MX").trim();
    if (!term) return [];
    return variants.filter((variant) =>
      variant.id !== oldItem?.variant_id &&
      Number(variant.stock) >= quantity &&
      [variant.products.name, variant.sku, variant.size, variant.color]
        .some((text) => text?.toLocaleLowerCase("es-MX").includes(term))
    ).slice(0, 12);
  }, [search, variants, oldItem?.variant_id, quantity]);

  const previousTotal = Number(layaway.total);
  const paid = Number(layaway.paid);
  const oldPrice = Number(oldItem?.unit_price || 0);
  const newPrice = Number(newVariant?.price || 0);
  const newSubtotal = oldItem && newVariant
    ? twoDecimals(Number(layaway.subtotal) - oldPrice * quantity + newPrice * quantity)
    : Number(layaway.subtotal);
  const newTotal = twoDecimals(newSubtotal - Number(layaway.discount));
  const newBalance = twoDecimals(newTotal - paid);
  const difference = twoDecimals(newTotal - previousTotal);
  const overpaid = newTotal < paid || newTotal < 0 || newSubtotal < Number(layaway.discount);
  const valid = !!oldItem && !!newVariant &&
    oldItem.variant_id != null &&
    oldItem.variant_id !== newVariant.id &&
    Number.isInteger(quantity) && quantity > 0 &&
    quantity <= Number(oldItem.quantity) &&
    Number(newVariant.stock) >= quantity &&
    reason.trim().length >= 5 && reason.trim().length <= 500 &&
    !overpaid;

  function resetConfirmation() {
    setConfirmed(false);
    setError("");
    // Si cambia algún dato, el siguiente intento es una operación distinta;
    // si solo hubo un error de red se conserva la clave para evitar duplicados.
    requestKey.current = null;
  }

  function pickOriginal(id: string) {
    setOldItemId(id);
    setQuantity(1);
    setNewVariantId("");
    setSearch("");
    resetConfirmation();
  }

  function pickQuantity(value: number) {
    setQuantity(value);
    setNewVariantId("");
    setSearch("");
    resetConfirmation();
  }

  function submit() {
    if (!valid || !oldItem || !newVariant || !confirmed || isPending) return;
    setError("");
    if (!requestKey.current) requestKey.current = crypto.randomUUID();
    const key = requestKey.current;

    startTransition(async () => {
      try {
        const result = await exchangeLayawayItem({
          layawayId: layaway.id,
          oldItemId: oldItem.id,
          newVariantId: newVariant.id,
          quantity,
          expectedOldQuantity: Number(oldItem.quantity),
          expectedTotal: previousTotal,
          expectedPaid: paid,
          expectedNewPrice: Number(newVariant.price),
          reason: reason.trim(),
          operationKey: key,
        });
        if (result.error) {
          setError(result.error);
          return;
        }
        router.refresh();
        onClose();
      } catch {
        setError("No se pudo confirmar el cambio. Vuelve a intentar sin modificar la selección para evitar duplicados.");
      }
    });
  }

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-[95] flex items-end justify-center bg-[#292725]/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={() => { if (!isPending) onClose(); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Cambiar prenda de apartado"
        className="flex max-h-[96dvh] w-full max-w-[680px] flex-col overflow-hidden rounded-t-2xl border border-[#E8DFD3] bg-[#FFFEFC] shadow-2xl sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E8DFD3] bg-[#FAF8F5] px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-[family-name:var(--font-playfair)] text-xl font-semibold text-[#292725]">
              <ArrowLeftRight className="h-5 w-5 shrink-0 text-[#B69A67]" />
              Cambiar prenda
            </h2>
            <p className="mt-1 text-xs text-[#82786E]">
              Folio {layaway.folio} · {layaway.customer_name}
            </p>
          </div>
          <button type="button" disabled={isPending} onClick={onClose}
            aria-label="Cerrar ventana de cambio" className="rounded-lg p-2 text-[#82786E] hover:bg-[#EEE8DF] disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          <div className="rounded-xl border border-[#D8C8B0] bg-[#F8F3EB] p-3.5 text-xs leading-relaxed text-[#75634A]">
            <ShieldCheck className="mr-1 inline h-4 w-4" />
            Tu clienta conserva íntegros su anticipo y todos sus abonos.
            La prenda devuelta regresará al inventario; la nueva quedará reservada.
            Solo se actualizan el total y el saldo si los precios son diferentes.
          </div>

          <div className="space-y-2">
            <label htmlFor="exchange-original" className="text-xs font-bold uppercase tracking-wider text-[#82786E]">
              1. Prenda que deseas devolver al inventario
            </label>
            <select id="exchange-original" value={oldItemId} disabled={isPending}
              onChange={(event) => pickOriginal(event.target.value)}
              className="min-h-12 w-full rounded-xl border border-[#E8DFD3] bg-white px-3 text-sm text-[#292725] focus:border-[#B69A67] focus:outline-none">
              {layaway.layaway_items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.product_name} · {item.variant_description || item.sku} ({item.quantity} × {money(Number(item.unit_price))})
                </option>
              ))}
            </select>
            {oldItem && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E8DFD3] bg-white px-3 py-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#292725]">{oldItem.product_name}</p>
                  <p className="text-[11px] text-[#82786E]">Apartadas: {oldItem.quantity} · Precio registrado: {money(oldPrice)}</p>
                </div>
                <label className="flex items-center gap-2 text-xs text-[#82786E]">
                  Cambiar unidades
                  <select aria-label="Unidades a cambiar" value={quantity} disabled={isPending}
                    onChange={(event) => pickQuantity(Number(event.target.value))}
                    className="h-10 min-w-16 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] px-2 font-semibold text-[#292725]">
                    {Array.from({ length: Math.min(Number(oldItem.quantity), 100) }, (_, i) => (
                      <option key={i + 1} value={i + 1}>{i + 1}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="exchange-search" className="text-xs font-bold uppercase tracking-wider text-[#82786E]">
              2. Busca la nueva prenda
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#82786E]" />
              <input id="exchange-search" type="search" value={search} disabled={isPending}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nombre, color, talla o código SKU"
                className="h-12 w-full rounded-xl border border-[#E8DFD3] bg-white pl-10 pr-3 text-sm text-[#292725] focus:border-[#B69A67] focus:outline-none"
              />
            </div>
            {search.trim() && (
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-[#E8DFD3] bg-white p-1">
                {available.length ? available.map((variant) => (
                  <button type="button" key={variant.id} disabled={isPending}
                    onClick={() => { setNewVariantId(variant.id); setSearch(""); resetConfirmation(); }}
                    className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-[#F8F6F2]">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#292725]">{variant.products.name}</p>
                      <p className="truncate text-xs text-[#82786E]">
                        {[variant.size, variant.color].filter(Boolean).join(" / ") || variant.sku} · Disponibles: {variant.stock}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-[#8C7049]">{money(Number(variant.price))}</p>
                  </button>
                )) : (
                  <p className="px-3 py-4 text-xs text-[#82786E]">
                    No hay prendas disponibles con esa búsqueda y cantidad. Intenta otro nombre o variante.
                  </p>
                )}
              </div>
            )}
            {newVariant && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#B69A67]/50 bg-[#B69A67]/10 px-3 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <Package className="h-5 w-5 shrink-0 text-[#8C7049]" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#292725]">{newVariant.products.name}</p>
                    <p className="truncate text-[11px] text-[#82786E]">
                      {[newVariant.size, newVariant.color].filter(Boolean).join(" / ") || newVariant.sku}
                    </p>
                    <p className="text-[11px] text-[#82786E]">Disponible: {newVariant.stock}</p>
                  </div>
                </div>
                <p className="shrink-0 text-sm font-semibold text-[#8C7049]">{money(newPrice)}</p>
              </div>
            )}
          </div>

          {oldItem && newVariant && (
            <div className="space-y-3 rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] p-4">
              <h3 className="font-[family-name:var(--font-playfair)] text-base font-semibold text-[#292725]">
                3. Vista previa del cambio
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="min-w-0 rounded-lg bg-white p-3">
                  <p className="text-[#82786E]">Prenda devuelta</p>
                  <p className="mt-1 break-words font-semibold text-[#292725]">{oldItem.product_name}</p>
                  <p className="mt-1 tabular-nums text-[#C67B5C]">−{money(oldPrice * quantity)}</p>
                </div>
                <div className="min-w-0 rounded-lg bg-white p-3">
                  <p className="text-[#82786E]">Nueva prenda</p>
                  <p className="mt-1 break-words font-semibold text-[#292725]">{newVariant.products.name}</p>
                  <p className="mt-1 tabular-nums text-[#7D8F6B]">+{money(newPrice * quantity)}</p>
                </div>
              </div>
              <div className="space-y-2 border-t border-[#E8DFD3] pt-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-[#82786E]">Total anterior</span>
                  <span className="tabular-nums text-[#292725]">{money(previousTotal)}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#82786E]">Diferencia de precio</span>
                  <span className="tabular-nums font-semibold text-[#292725]">{difference > 0 ? "+" : ""}{money(difference)}</span>
                </div>
                <div className="flex justify-between gap-3 font-semibold">
                  <span className="text-[#292725]">Nuevo total</span>
                  <span className="tabular-nums text-[#292725]">{money(newTotal)}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#82786E]">Anticipo inicial (sin cambios)</span>
                  <span className="tabular-nums text-[#7D8F6B]">{money(Number(layaway.deposit))}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#82786E]">Total abonado (sin cambios)</span>
                  <span className="tabular-nums text-[#7D8F6B]">{money(paid)}</span>
                </div>
                <div className="flex justify-between gap-3 border-t border-[#E8DFD3] pt-3">
                  <span className="font-semibold text-[#292725]">Nuevo saldo por pagar</span>
                  <strong className="font-[family-name:var(--font-playfair)] text-xl tabular-nums text-[#B69A67]">
                    {money(Math.max(0, newBalance))}
                  </strong>
                </div>
              </div>
              {overpaid && (
                <p role="alert" className="flex gap-2 rounded-lg border border-[#C67B5C]/30 bg-[#C67B5C]/10 p-3 text-xs text-[#A34E3B]">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  La nueva prenda dejaría un saldo a favor de {money(Math.max(0, -newBalance))}.
                  No se permite cambiarla automáticamente hasta resolver esa diferencia. Los pagos no se tocarán.
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="exchange-reason" className="text-xs font-semibold text-[#82786E]">
              Motivo del cambio (se guardará en el historial)
            </label>
            <textarea id="exchange-reason" rows={2} maxLength={500} value={reason}
              disabled={isPending}
              onChange={(event) => { setReason(event.target.value); resetConfirmation(); }}
              className="w-full resize-none rounded-lg border border-[#E8DFD3] bg-white p-3 text-sm text-[#292725] focus:border-[#B69A67] focus:outline-none"
            />
          </div>

          {valid && (
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#D8C8B0] bg-[#F8F3EB] p-3">
              <input type="checkbox" checked={confirmed} disabled={isPending}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#B69A67]" />
              <span className="text-xs leading-relaxed text-[#75634A]">
                Confirmo que revisé ambas prendas, su disponibilidad, el precio y el nuevo saldo.
                Entiendo que el inventario cambiará pero el anticipo y los abonos permanecerán iguales.
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-[#C67B5C]/30 bg-[#C67B5C]/10 p-3 text-xs text-[#A34E3B]">
              {error}
            </p>
          )}
        </div>

        <footer className="flex shrink-0 gap-2 border-t border-[#E8DFD3] bg-white p-3 sm:px-6 sm:py-4">
          <button type="button" onClick={onClose} disabled={isPending}
            className="h-12 flex-1 rounded-lg border border-[#E8DFD3] text-sm font-semibold text-[#82786E] disabled:opacity-50">
            Cancelar
          </button>
          <button type="button" disabled={isPending || !valid || !confirmed}
            onClick={submit}
            className="inline-flex h-12 flex-[1.3] items-center justify-center gap-2 rounded-lg bg-[#B69A67] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#A88A5A] disabled:cursor-not-allowed disabled:opacity-45">
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Confirmar cambio de prenda
          </button>
        </footer>
      </section>
    </div>
  );
}
