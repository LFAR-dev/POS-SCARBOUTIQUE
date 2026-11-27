"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeftRight, Check, CircleCheck, Loader2, PackageCheck, Search, X } from "lucide-react";
import { exchangeLayawayItem } from "./actions";

type Item = {
  id: string;
  variant_id: string | null;
  product_name: string;
  variant_description: string | null;
  sku: string;
  quantity: number;
  unit_price: number;
  line_total: number;
};
type Layaway = {
  id: string;
  folio: string;
  customer_name: string;
  status: string;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  deposit: number;
  balance: number;
  layaway_items: Item[];
};
type Variant = {
  id: string;
  product_id: string;
  sku: string;
  size: string | null;
  color: string | null;
  price: number;
  stock: number;
  products: { name: string };
};
type Props = {
  layaway: Layaway;
  variants: Variant[];
  onClose: () => void;
  onSuccess?: () => void;
};

const money = (value: number) => new Intl.NumberFormat("es-MX", {
  style: "currency", currency: "MXN",
}).format(Number(value) || 0);

export function LayawayExchangeModal({ layaway, variants, onClose, onSuccess }: Props) {
  const router = useRouter();
  const [oldItemId, setOldItemId] = useState(layaway.layaway_items.find(it => it.variant_id)?.id || "");
  const [newVariantId, setNewVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [query, setQuery] = useState("");
  const [reason, setReason] = useState("Cambio solicitado por la clienta");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const idempotency = useRef<string | null>(null);

  const original = layaway.layaway_items.find(it => it.id === oldItemId);
  const replacement = variants.find(v => v.id === newVariantId);
  const available = useMemo(() => {
    const phrase = query.trim().toLocaleLowerCase("es-MX");
    return variants.filter(v => v.stock > 0 && v.id !== original?.variant_id &&
      (!phrase || [v.products.name, v.sku, v.size || "", v.color || ""]
        .join(" ").toLocaleLowerCase("es-MX").includes(phrase))
    ).slice(0, 60);
  }, [variants, original?.variant_id, query]);

  const validQuantity = Boolean(original && Number.isSafeInteger(quantity) &&
    quantity > 0 && quantity <= Number(original.quantity) &&
    replacement && Number(replacement.stock) >= quantity);
  const subtotal = validQuantity && original && replacement
    ? Math.round((Number(layaway.subtotal) -
      Number(original.unit_price) * quantity +
      Number(replacement.price) * quantity) * 100) / 100 : Number(layaway.subtotal);
  const total = Math.round((subtotal - Number(layaway.discount)) * 100) / 100;
  const balance = Math.round((total - Number(layaway.paid)) * 100) / 100;
  const allowed = validQuantity && total >= 0 && balance >= 0 && reason.trim().length >= 8 && confirmed && !pending;

  function chooseOriginal(id: string) {
    setOldItemId(id);
    setNewVariantId("");
    setQuery("");
    setQuantity(1);
    setConfirmed(false);
    setError("");
    idempotency.current = crypto.randomUUID();
  }

  function chooseReplacement(id: string) {
    setNewVariantId(id);
    setConfirmed(false);
    setError("");
    idempotency.current = crypto.randomUUID();
  }

  function save() {
    setError("");
    if (!allowed || !original || !replacement) return;
    const requestId = idempotency.current ?? crypto.randomUUID();
    idempotency.current = requestId;
    startTransition(async () => {
      try {
        const result = await exchangeLayawayItem({
          layaway_id: layaway.id,
          old_item_id: original.id,
          new_variant_id: replacement.id,
          quantity,
          expected_old_quantity: Number(original.quantity),
          expected_old_price: Number(original.unit_price),
          expected_new_price: Number(replacement.price),
          expected_total: Number(layaway.total),
          expected_paid: Number(layaway.paid),
          reason: reason.trim(),
          request_id: requestId,
        });
        if (result.error) {
          setError(result.error);
          return;
        }
        router.refresh();
        onSuccess?.();
        onClose();
      } catch {
        // Reutilizar la misma clave si se pierde conexión evita ejecutar 2
        // intercambios cuando la primera operación sí quedó registrada.
        setError("No se pudo confirmar la conexión. Reintenta sin cambiar tu selección.");
      }
    });
  }

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-[#292725]/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-label="Cambiar prenda de un apartado"
        onClick={event => event.stopPropagation()}
        className="flex max-h-[96dvh] w-full max-w-[740px] flex-col overflow-hidden rounded-t-2xl border border-[#E8DFD3] bg-[#FAF8F5] shadow-2xl sm:max-h-[92dvh] sm:rounded-2xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E8DFD3] bg-white px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-[family-name:var(--font-playfair)] text-lg font-semibold text-[#292725]">
              <ArrowLeftRight className="h-5 w-5 shrink-0 text-[#B69A67]" />
              Cambiar prenda del apartado
            </h2>
            <p className="mt-1 truncate text-xs text-[#82786E]">{layaway.folio} · {layaway.customer_name}</p>
          </div>
          <button type="button" aria-label="Cerrar" onClick={onClose} disabled={pending}
            className="rounded-lg p-2 text-[#82786E] hover:bg-[#F0EBE3] disabled:opacity-40">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6">
          <div className="flex items-start gap-2 rounded-xl border border-[#7D8F6B]/20 bg-[#7D8F6B]/10 p-3 text-xs leading-relaxed text-[#536D48]">
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <p>El anticipo y todos los abonos se conservan. La prenda anterior vuelve al inventario y la nueva se reserva únicamente después de confirmar.</p>
          </div>

          <section>
            <label htmlFor="layaway-old-item" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#786D62]">
              1 · ¿Qué prenda desea cambiar?
            </label>
            <select id="layaway-old-item" value={oldItemId} onChange={e => chooseOriginal(e.target.value)}
              disabled={pending}
              className="min-h-12 w-full rounded-xl border border-[#E8DFD3] bg-white px-3 py-2 text-sm text-[#292725] focus:border-[#B69A67] focus:outline-none">
              {layaway.layaway_items.filter(it => it.variant_id).map(it => (
                <option key={it.id} value={it.id}>{it.product_name} · {it.variant_description || it.sku} ({it.quantity} pieza{it.quantity === 1 ? "" : "s"})</option>
              ))}
            </select>
            {original && (
              <div className="mt-2 flex flex-wrap justify-between gap-2 rounded-lg bg-white px-3 py-3 text-xs text-[#786D62]">
                <span>Precio apartado: <strong className="text-[#292725]">{money(original.unit_price)} c/u</strong></span>
                <span>Se devolverá al stock: <strong className="text-[#292725]">{quantity} pieza{quantity === 1 ? "" : "s"}</strong></span>
              </div>
            )}
            {original && Number(original.quantity) > 1 && (
              <label className="mt-3 block text-xs font-semibold text-[#786D62]">Cantidad a cambiar
                <input type="number" min={1} max={original.quantity} step={1} value={quantity}
                  disabled={pending}
                  onChange={e => { setQuantity(Number(e.target.value)); setConfirmed(false); idempotency.current = crypto.randomUUID(); }}
                  className="mt-1 block h-11 w-28 rounded-lg border border-[#E8DFD3] bg-white px-3 text-sm text-[#292725]" />
              </label>
            )}
          </section>

          <section>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#786D62]">2 · Selecciona la nueva prenda</p>
            <label className="relative block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#82786E]" />
              <input type="search" value={query} onChange={e => setQuery(e.target.value)}
                placeholder="Buscar nombre, talla, color o código…"
                className="h-12 w-full rounded-xl border border-[#E8DFD3] bg-white pl-10 pr-3 text-sm text-[#292725] placeholder:text-[#B0A598] focus:border-[#B69A67] focus:outline-none" />
            </label>
            <div className="mt-3 grid max-h-[230px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {available.length === 0 && (
                <div className="col-span-full rounded-lg border border-dashed border-[#E8DFD3] bg-white p-5 text-center text-sm text-[#82786E]">
                  No hay prendas disponibles con esta búsqueda.
                </div>
              )}
              {available.map(v => (
                <button key={v.id} type="button" disabled={pending || v.stock < quantity}
                  onClick={() => chooseReplacement(v.id)}
                  aria-pressed={v.id === newVariantId}
                  className={"min-w-0 rounded-xl border p-3 text-left transition-colors disabled:opacity-40 " +
                    (v.id === newVariantId ? "border-[#B69A67] bg-[#B69A67]/10 ring-1 ring-[#B69A67]/35"
                      : "border-[#E8DFD3] bg-white hover:border-[#B69A67]/60")}>
                  <p className="break-words text-sm font-semibold text-[#292725]">{v.products.name}</p>
                  <p className="mt-1 text-xs text-[#82786E]">{[v.size, v.color, v.sku].filter(Boolean).join(" · ")}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <strong className="text-sm text-[#8C7049]">{money(v.price)}</strong>
                    <span className="text-[11px] text-[#82786E]">Stock: {v.stock}</span>
                  </div>
                  {v.id === newVariantId && <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#8C7049]"><Check className="h-3 w-3" /> Seleccionada</p>}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-[#E8DFD3] bg-white p-4 sm:p-5">
            <h3 className="text-sm font-semibold text-[#292725]">3 · Revisa el resultado</h3>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3 text-[#786D62]">
                <span>Precio de la prenda anterior ({quantity} pza.)</span>
                <span className="shrink-0">− {money((original?.unit_price || 0) * quantity)}</span>
              </div>
              <div className="flex justify-between gap-3 text-[#786D62]">
                <span>Precio de la prenda nueva ({quantity} pza.)</span>
                <span className="shrink-0">+ {replacement ? money(replacement.price * quantity) : "Selecciona una prenda"}</span>
              </div>
              <div className="border-t border-[#E8DFD3] pt-2" />
              <div className="flex justify-between gap-3 text-[#786D62]">
                <span>Total actualizado</span><strong className="text-[#292725]">{replacement ? money(total) : "—"}</strong>
              </div>
              <div className="flex justify-between gap-3 text-[#786D62]">
                <span>Anticipo original (sin cambios)</span><strong className="text-[#536D48]">{money(layaway.deposit)}</strong>
              </div>
              <div className="flex justify-between gap-3 text-[#786D62]">
                <span>Total abonado (sin cambios)</span><strong className="text-[#536D48]">{money(layaway.paid)}</strong>
              </div>
            </div>
            <div className="mt-4 flex items-end justify-between gap-3 rounded-lg border-l-4 border-[#B69A67] bg-[#F0EBE3] p-3">
              <div><p className="text-[11px] font-bold uppercase tracking-wider text-[#786D62]">Nuevo saldo por cobrar</p>
                <p className="mt-1 text-xs text-[#82786E]">Antes: {money(layaway.balance)}</p></div>
              <strong className="text-xl text-[#292725]">{replacement ? money(balance) : "—"}</strong>
            </div>
            {replacement && balance < 0 && (
              <p role="alert" className="mt-3 flex gap-2 text-xs text-[#A34E3B]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                Esta prenda cuesta menos que lo ya abonado. Antes se debe resolver una devolución o saldo a favor; el sistema no alterará pagos automáticamente.
              </p>
            )}
          </section>

          <section>
            <label htmlFor="layaway-exchange-reason" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#786D62]">Motivo del cambio</label>
            <textarea id="layaway-exchange-reason" rows={2} maxLength={400} value={reason}
              disabled={pending} onChange={e => { setReason(e.target.value); setConfirmed(false); }}
              className="w-full resize-none rounded-xl border border-[#E8DFD3] bg-white px-3 py-2.5 text-sm text-[#292725] focus:border-[#B69A67] focus:outline-none"
              placeholder="Ej.: La clienta prefirió otro color o talla…" />
            <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-lg border border-[#D9CCB8] bg-white p-3 text-xs leading-relaxed text-[#655B51]">
              <input type="checkbox" checked={confirmed} disabled={pending}
                onChange={e => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#B69A67]" />
              <span>Confirmo que revisé la nueva prenda, el inventario y el saldo. Se conservarán el anticipo y los abonos; el cambio quedará registrado en el historial.</span>
            </label>
          </section>
          {error && <p role="alert" className="rounded-xl border border-[#C67B5C]/30 bg-[#C67B5C]/10 p-3 text-xs text-[#A34E3B]">{error}</p>}
        </div>

        <footer className="flex shrink-0 gap-2 border-t border-[#E8DFD3] bg-white px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-6">
          <button type="button" onClick={onClose} disabled={pending}
            className="min-h-12 flex-1 rounded-lg border border-[#E8DFD3] text-sm font-medium text-[#786D62] hover:bg-[#F0EBE3] disabled:opacity-40">Cancelar</button>
          <button type="button" onClick={save} disabled={!allowed}
            className="inline-flex min-h-12 flex-[1.5] items-center justify-center gap-2 rounded-lg bg-[#B69A67] px-3 text-sm font-semibold text-white hover:bg-[#A88A5A] disabled:cursor-not-allowed disabled:opacity-45">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />}
            Confirmar cambio
          </button>
        </footer>
      </section>
    </div>
  );
}
