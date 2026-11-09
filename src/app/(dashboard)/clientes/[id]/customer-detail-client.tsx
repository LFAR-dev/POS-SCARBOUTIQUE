"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Phone,
  Mail,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Calendar,
  DollarSign,
  Trash2,
  Loader2,
  X,
  Check,
  Bookmark,
} from "lucide-react";
import { cancelCredit } from "../../creditos/actions";
import { NewCreditModal } from "../../creditos/new-credit-modal";
import { CreditPaymentModal } from "../../creditos/payment-modal";

type Customer = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
};

type Credit = {
  id: string;
  folio: string;
  total: number;
  deposit: number;
  paid: number;
  balance: number;
  purchase_date: string;
  due_date: string;
  status: string;
  created_at: string;
  credit_items: {
    product_name: string;
    variant_description: string | null;
    sku: string;
    quantity: number;
    unit_price: number;
    line_total: number;
  }[];
  credit_payments: { amount: number; method: string; reference: string | null; created_at: string }[];
};

type Layaway = {
  id: string;
  folio: string;
  total: number;
  deposit: number;
  paid: number;
  balance: number;
  status: string;
  due_date: string | null;
  created_at: string;
};

type Variant = any;

export function CustomerDetailClient({
  customer,
  initialCredits,
  layaways,
  variants,
}: {
  customer: Customer;
  initialCredits: Credit[];
  layaways: Layaway[];
  variants: Variant[];
}) {
  const [showCreditForm, setShowCreditForm] = useState(false);
  const [paymentFor, setPaymentFor] = useState<Credit | null>(null);
  const [cancelFor, setCancelFor] = useState<Credit | null>(null);

  const activeCredits = initialCredits.filter((c) => c.status === "active");
  const paidCredits = initialCredits.filter((c) => c.status === "paid");
  const totalBalance = activeCredits.reduce((s, c) => s + Number(c.balance), 0);

  const activeLayaways = layaways.filter((l) => l.status === "active");
  const layawayBalance = activeLayaways.reduce((s, l) => s + Number(l.balance), 0);

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/clientes"
          className="inline-flex items-center gap-1 text-xs text-[#82786E] hover:text-[#B69A67] mb-3"
        >
          <ArrowLeft className="w-3 h-3" />
          Volver a clientes
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h1 className="font-[family-name:var(--font-playfair)] text-2xl sm:text-3xl text-[#292725]">
              {customer.full_name}
            </h1>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-[#82786E]">
              {customer.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  {customer.phone}
                </span>
              )}
              {customer.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3 h-3" />
                  {customer.email}
                </span>
              )}
            </div>
            {customer.notes && (
              <p className="text-xs text-[#82786E] mt-2 italic">{customer.notes}</p>
            )}
          </div>
          <button
            onClick={() => setShowCreditForm(true)}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            Nuevo crédito
          </button>
        </div>
      </div>

      {/* Saldos globales */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="p-4 rounded-xl bg-white border border-[#E8DFD3]">
          <p className="text-[10px] text-[#82786E] uppercase tracking-wider">
            Créditos pendientes
          </p>
          <p className="font-[family-name:var(--font-playfair)] text-2xl text-[#292725] mt-1">
            ${totalBalance.toFixed(2)}
          </p>
          <p className="text-[10px] text-[#82786E] mt-0.5">
            {activeCredits.length} {activeCredits.length === 1 ? "crédito activo" : "créditos activos"}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-[#B69A67]/10 border border-[#B69A67]/30">
          <p className="text-[10px] text-[#82786E] uppercase tracking-wider">
            Apartados pendientes
          </p>
          <p className="font-[family-name:var(--font-playfair)] text-2xl text-[#B69A67] mt-1">
            ${layawayBalance.toFixed(2)}
          </p>
          <p className="text-[10px] text-[#82786E] mt-0.5">
            {activeLayaways.length} {activeLayaways.length === 1 ? "apartado" : "apartados"}
          </p>
        </div>
      </div>

      {/* Créditos activos */}
      <div className="mb-6">
        <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-3">
          Créditos activos
        </h2>
        {activeCredits.length === 0 ? (
          <div className="text-center py-10 bg-white rounded-xl border border-[#E8DFD3]">
            <CheckCircle2 className="w-8 h-8 text-[#7D8F6B] mx-auto mb-2" />
            <p className="text-sm text-[#82786E]">Sin créditos pendientes</p>
            <p className="text-xs text-[#C8BCAF] mt-1">Esta clienta está al día</p>
          </div>
        ) : (
          <div className="space-y-2">
            {activeCredits.map((c) => (
              <CreditCard
                key={c.id}
                credit={c}
                onPayment={() => setPaymentFor(c)}
                onCancel={() => setCancelFor(c)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Historial de créditos pagados */}
      {paidCredits.length > 0 && (
        <div className="mb-6">
          <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-3">
            Historial de créditos liquidados
          </h2>
          <div className="space-y-2">
            {paidCredits.map((c) => (
              <div
                key={c.id}
                className="p-4 bg-white rounded-xl border border-[#E8DFD3] opacity-70"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-[#292725]">{c.folio}</p>
                    <p className="text-[10px] text-[#82786E]">
                      Compra: {new Date(c.purchase_date).toLocaleDateString("es-MX")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-[#7D8F6B]">
                      ${Number(c.total).toFixed(2)}
                    </p>
                    <p className="text-[10px] text-[#7D8F6B]">Liquidado</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Apartados */}
      {layaways.length > 0 && (
        <div>
          <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-3">
            Apartados
          </h2>
          <div className="space-y-2">
            {layaways.map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between p-4 bg-white rounded-xl border border-[#E8DFD3]"
              >
                <div>
                  <p className="text-sm font-medium text-[#292725]">{l.folio}</p>
                  <p className="text-[10px] text-[#82786E]">
                    {new Date(l.created_at).toLocaleDateString("es-MX")}
                    {l.due_date && ` · Vence ${new Date(l.due_date).toLocaleDateString("es-MX")}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-[#292725]">
                    ${Number(l.balance).toFixed(2)}
                  </p>
                  <p className="text-[10px] text-[#82786E] capitalize">{l.status}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showCreditForm && (
        <NewCreditModal
          customer={customer}
          variants={variants}
          onClose={() => setShowCreditForm(false)}
        />
      )}

      {paymentFor && (
        <CreditPaymentModal
          creditId={paymentFor.id}
          folio={paymentFor.folio}
          balance={Number(paymentFor.balance)}
          onClose={() => setPaymentFor(null)}
        />
      )}

      {cancelFor && (
        <CancelCreditModal
          credit={cancelFor}
          onClose={() => setCancelFor(null)}
        />
      )}
    </div>
  );
}

function CreditCard({
  credit,
  onPayment,
  onCancel,
}: {
  credit: Credit;
  onPayment: () => void;
  onCancel: () => void;
}) {
  const dueDate = new Date(credit.due_date);
  const today = new Date();
  const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const isOverdue = daysUntilDue < 0;
  const isSoon = daysUntilDue >= 0 && daysUntilDue <= 7;

  return (
    <div className="p-4 bg-white rounded-xl border border-[#E8DFD3]">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-medium text-[#292725]">{credit.folio}</p>
            {isOverdue && (
              <span className="text-[10px] uppercase tracking-wider font-medium text-[#C67B5C] bg-[#C67B5C]/10 px-2 py-0.5 rounded inline-flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Vencido
              </span>
            )}
            {isSoon && !isOverdue && (
              <span className="text-[10px] uppercase tracking-wider font-medium text-[#B69A67] bg-[#B69A67]/10 px-2 py-0.5 rounded inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Vence en {daysUntilDue}d
              </span>
            )}
          </div>
          <p className="text-[10px] text-[#82786E] mt-0.5">
            Compra: {new Date(credit.purchase_date).toLocaleDateString("es-MX")} · Vence:{" "}
            {dueDate.toLocaleDateString("es-MX")}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[10px] text-[#82786E] uppercase tracking-wider">Saldo</p>
          <p className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
            ${Number(credit.balance).toFixed(2)}
          </p>
        </div>
      </div>

      <div className="space-y-1 mb-3">
        {credit.credit_items.map((it, i) => (
          <div key={i} className="flex justify-between text-xs">
            <span className="text-[#82786E] truncate">
              {it.quantity}× {it.product_name}
              {it.variant_description && ` · ${it.variant_description}`}
            </span>
            <span className="text-[#292725] shrink-0 ml-2">
              ${Number(it.line_total).toFixed(2)}
            </span>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <button
          onClick={onPayment}
          className="flex-1 h-9 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-xs font-medium transition-colors"
        >
          Registrar abono
        </button>
        <button
          onClick={onCancel}
          className="h-9 px-3 rounded-lg border border-[#E8DFD3] text-[#C67B5C] text-xs font-medium hover:bg-[#C67B5C]/10 transition-colors"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

function CancelCreditModal({
  credit,
  onClose,
}: {
  credit: Credit;
  onClose: () => void;
}) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCancel() {
    setError(null);
    startTransition(async () => {
      const result = await cancelCredit(credit.id, reason);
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
              Cancelar crédito
            </h3>
            <p className="text-sm text-[#82786E] mt-1">
              Se devolverán los productos al inventario. {Number(credit.deposit) > 0 && `El anticipo de $${Number(credit.deposit).toFixed(2)} se registra como devolución.`}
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
            Cancelar crédito
          </button>
        </div>
      </div>
    </div>
  );
}
