"use client";

import { useState, useTransition } from "react";
import { Plus, Loader2, AlertTriangle, Check, Package, Calendar, X, ImageIcon, UserRound, Phone, ArrowLeftRight } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LayawayForm } from "./layaway-form";
import { LayawayPaymentModal } from "./payment-modal";
import { LayawayShareModal } from "./layaway-share-modal";
import { LayawayExchangeModal } from "./layaway-exchange-modal";
import { cancelLayaway, markLayawayDelivered, linkLayawayCustomer } from "./actions";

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

type Layaway = {
  id: string;
  folio: string;
  customer_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  subtotal: number;
  discount: number;
  total: number;
  deposit: number;
  paid: number;
  balance: number;
  due_date: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  layaway_items: {
    id: string;
    variant_id: string | null;
    product_name: string;
    variant_description: string | null;
    sku: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    created_at: string;
  }[];
  layaway_payments: { amount: number; method: string; created_at: string }[];
  layaway_item_exchanges: {
    id: string;
    old_product_name: string;
    new_product_name: string;
    quantity: number;
    old_unit_price: number;
    new_unit_price: number;
    reason: string;
    created_at: string;
  }[];
};

type Props = {
  initial: Layaway[];
  customers: Customer[];
  variants: Variant[];
};

const STATUS_LABEL: Record<string, { label: string; color: string; bg: string }> = {
  active: { label: "Activo", color: "text-[#B69A67]", bg: "bg-[#B69A67]/10" },
  paid: { label: "Liquidado", color: "text-[#7D8F6B]", bg: "bg-[#7D8F6B]/10" },
  delivered: { label: "Entregado", color: "text-[#82786E]", bg: "bg-[#82786E]/10" },
  cancelled: { label: "Cancelado", color: "text-[#C67B5C]", bg: "bg-[#C67B5C]/10" },
};

export function LayawaysClient({ initial, customers, variants }: Props) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [paymentFor, setPaymentFor] = useState<Layaway | null>(null);
  const [cancelFor, setCancelFor] = useState<Layaway | null>(null);
  const [shareFor, setShareFor] = useState<string | null>(null);
  const [exchangeFor, setExchangeFor] = useState<Layaway | null>(null);
  const [linking, setLinking] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<{ id: string; message: string } | null>(null);
  const [filter, setFilter] = useState<"all" | "active" | "paid" | "cancelled">("all");
  const [, startTransition] = useTransition();

  const filtered = initial.filter((l) => {
    if (filter === "all") return l.status !== "delivered" && l.status !== "cancelled";
    if (filter === "active") return l.status === "active";
    if (filter === "paid") return l.status === "paid";
    if (filter === "cancelled") return l.status === "cancelled";
    return true;
  });

  const activeCount = initial.filter((l) => l.status === "active").length;
  const totalBalance = initial
    .filter((l) => l.status === "active")
    .reduce((s, l) => s + Number(l.balance), 0);

  function handleDelivered(id: string) {
    startTransition(async () => {
      await markLayawayDelivered(id);
      router.refresh();
    });
  }

  async function openCustomerProfile(layawayId: string) {
    if (linking) return;
    setLinking(layawayId);
    setProfileError(null);
    try {
      const result = await linkLayawayCustomer(layawayId);
      if (result.customerId) {
        router.push("/clientes/" + result.customerId);
        router.refresh();
      } else {
        setProfileError({ id: layawayId, message: result.error || "No se pudo vincular el perfil." });
      }
    } catch {
      setProfileError({ id: layawayId, message: "No se pudo abrir el perfil. Intenta de nuevo." });
    } finally {
      setLinking(null);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
        <div className="p-4 rounded-xl bg-white border border-[#E8DFD3]">
          <p className="text-[10px] text-[#82786E] uppercase tracking-wider">Activos</p>
          <p className="font-[family-name:var(--font-playfair)] text-2xl text-[#292725] mt-1">
            {activeCount}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#B69A67]/10 border border-[#B69A67]/30">
          <p className="text-[10px] text-[#82786E] uppercase tracking-wider">Saldo por cobrar</p>
          <p className="font-[family-name:var(--font-playfair)] text-2xl text-[#B69A67] mt-1">
            ${totalBalance.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex gap-1 p-1 bg-[#F0EBE3] rounded-lg">
          {[
            { v: "all", l: "Activos" },
            { v: "paid", l: "Liquidados" },
            { v: "cancelled", l: "Cancelados" },
          ].map((t) => (
            <button
              key={t.v}
              onClick={() => setFilter(t.v as any)}
              className={`h-8 px-3 rounded-md text-xs font-medium transition-all ${
                filter === t.v
                  ? "bg-white text-[#292725] shadow-sm"
                  : "text-[#82786E] hover:text-[#292725]"
              }`}
            >
              {t.l}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nuevo apartado
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#E8DFD3]">
          <Package className="w-8 h-8 text-[#C8BCAF] mx-auto mb-3" />
          <p className="text-sm text-[#82786E]">
            {filter === "all" ? "No hay apartados activos" : "No hay apartados en esta vista"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((l) => {
            const status = STATUS_LABEL[l.status] ?? STATUS_LABEL.active;
            const phone = l.customer_phone || customers.find((c) => c.id === l.customer_id)?.phone;
            const isOverdue =
              l.status === "active" && l.due_date && new Date(l.due_date) < new Date();

            return (
              <div
                key={l.id}
                className="p-4 bg-white rounded-xl border border-[#E8DFD3]"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-[#292725] truncate">
                        {l.customer_name}
                      </p>
                      <span className={`text-[10px] uppercase tracking-wider font-medium px-2 py-0.5 rounded ${status.color} ${status.bg}`}>
                        {status.label}
                      </span>
                      {isOverdue && (
                        <span className="text-[10px] uppercase tracking-wider font-medium text-[#C67B5C] bg-[#C67B5C]/10 px-2 py-0.5 rounded inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Vencido
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#82786E] mt-0.5">
                      {l.folio}
                      {l.due_date && ` · Vence ${new Date(l.due_date).toLocaleDateString("es-MX")}`}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-[#82786E]">
                      <Phone className="h-3.5 w-3.5" />
                      {phone || "Sin teléfono registrado"}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] text-[#82786E] uppercase tracking-wider">Saldo</p>
                    <p className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
                      ${Number(l.balance).toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="space-y-1 mb-3">
                  {l.layaway_items.map((it, i) => (
                    <div key={i} className="flex justify-between text-xs">
                      <span className="text-[#82786E] truncate">
                        {it.quantity}× {it.product_name}
                        {it.variant_description && ` · ${it.variant_description}`}
                      </span>
                      <span className="text-[#292725] shrink-0 ml-2">
                        ${(Number(it.unit_price) * it.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>

                {l.layaway_item_exchanges?.length > 0 && (
                  <details className="mb-3 rounded-lg border border-[#E8DFD3] bg-[#FAF8F5] p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-[#8C7049]">
                      <ArrowLeftRight className="mr-1.5 inline h-3.5 w-3.5" />
                      Historial de cambios ({l.layaway_item_exchanges.length})
                    </summary>
                    <div className="mt-3 space-y-3">
                      {[...l.layaway_item_exchanges]
                        .sort((a, b) => b.created_at.localeCompare(a.created_at))
                        .map(change => (
                          <div key={change.id} className="border-t border-[#E8DFD3] pt-2 text-xs text-[#786D62]">
                            <p className="font-semibold text-[#292725]">{change.quantity}× {change.old_product_name} → {change.new_product_name}</p>
                            <p className="mt-1">Antes: ${Number(change.old_unit_price).toFixed(2)} · Después: ${Number(change.new_unit_price).toFixed(2)} por pieza</p>
                            <p className="mt-1">{change.reason}</p>
                            <p className="mt-1 text-[11px] text-[#9D9286]">{new Date(change.created_at).toLocaleString("es-MX")}</p>
                          </div>
                        ))}
                    </div>
                  </details>
                )}

                <div className="mb-2">
                  {l.customer_id ? (
                    <Link href={`/clientes/${l.customer_id}`} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C7049] hover:underline">
                      <UserRound className="h-4 w-4" /> Ver perfil e historial
                    </Link>
                  ) : (
                    <button type="button" disabled={linking === l.id} onClick={() => openCustomerProfile(l.id)} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C7049] hover:underline disabled:opacity-50">
                      {linking === l.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserRound className="h-4 w-4" />}
                      Crear/vincular perfil e historial
                    </button>
                  )}
                  {profileError?.id === l.id && <p role="alert" className="mt-1 text-xs text-[#C67B5C]">{profileError.message}</p>}
                </div>

                {(l.status === "active" || l.status === "paid") && (
                  <button
                    type="button"
                    onClick={() => setShareFor(l.id)}
                    className="mb-2 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#B69A67]/40 bg-[#B69A67]/10 text-xs font-medium text-[#8C7049] transition-colors hover:bg-[#B69A67]/20"
                  >
                    <ImageIcon className="h-4 w-4" /> Compartir estado como imagen
                  </button>
                )}

                {(l.status === "active" || l.status === "paid") &&
                  l.layaway_items.some(item => item.variant_id) && (
                  <button type="button" onClick={() => setExchangeFor(l)}
                    className="mb-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#B69A67]/40 bg-white px-3 text-xs font-semibold text-[#8C7049] transition-colors hover:bg-[#B69A67]/10">
                    <ArrowLeftRight className="h-4 w-4" /> Cambiar prenda sin perder abonos
                  </button>
                )}

                {l.status === "active" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => setPaymentFor(l)}
                      className="flex-1 h-9 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-xs font-medium transition-colors"
                    >
                      Registrar abono
                    </button>
                    <button
                      onClick={() => setCancelFor(l)}
                      className="h-9 px-3 rounded-lg border border-[#E8DFD3] text-[#C67B5C] text-xs font-medium hover:bg-[#C67B5C]/10 transition-colors"
                    >
                      Cancelar
                    </button>
                  </div>
                )}

                {l.status === "paid" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleDelivered(l.id)}
                      className="flex-1 h-9 rounded-lg bg-[#7D8F6B] hover:bg-[#6c7d5c] text-white text-xs font-medium transition-colors"
                    >
                      Marcar como entregado
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <LayawayForm
          customers={customers}
          variants={variants}
          onClose={() => setShowForm(false)}
        />
      )}

      {paymentFor && (
        <LayawayPaymentModal
          layawayId={paymentFor.id}
          folio={paymentFor.folio}
          balance={Number(paymentFor.balance)}
          onClose={() => setPaymentFor(null)}
        />
      )}

      {shareFor && (
        <LayawayShareModal layawayId={shareFor} onClose={() => setShareFor(null)} />
      )}

      {exchangeFor && (
        <LayawayExchangeModal layaway={exchangeFor} variants={variants}
          onClose={() => setExchangeFor(null)} />
      )}

      {cancelFor && (
        <CancelModal
          layaway={cancelFor}
          onClose={() => setCancelFor(null)}
        />
      )}
    </div>
  );
}

function CancelModal({ layaway, onClose }: { layaway: Layaway; onClose: () => void }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCancel() {
    setError(null);
    startTransition(async () => {
      const result = await cancelLayaway(layaway.id, reason);
      if (result.error) setError(result.error);
      else {
        router.refresh();
        onClose();
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#292725]/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-[#E8DFD3] shadow-xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-[#C67B5C]/10 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-[#C67B5C]" />
          </div>
          <div>
            <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
              Cancelar apartado
            </h3>
            <p className="text-sm text-[#82786E] mt-1">
              Se devolverán los productos al inventario. {layaway.deposit > 0 && `El anticipo de $${Number(layaway.deposit).toFixed(2)} se registra como devolución.`}
            </p>
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
            Motivo
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="Ej: No pudo completar el pago"
            className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#C67B5C]/30 focus:border-[#C67B5C] resize-none"
          />
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
            {error}
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={onClose}
            disabled={isPending}
            className="flex-1 h-10 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] disabled:opacity-50"
          >
            Volver
          </button>
          <button
            onClick={handleCancel}
            disabled={isPending}
            className="flex-1 h-10 rounded-lg bg-[#C67B5C] hover:bg-[#B36A4D] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
            Confirmar cancelación
          </button>
        </div>
      </div>
    </div>
  );
}
