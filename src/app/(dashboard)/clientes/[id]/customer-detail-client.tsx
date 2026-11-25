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
import { CreditStatementShareButton } from "../../creditos/credit-statement-share";

type Customer = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
};

type AccountItem = {
  product_name: string;
  variant_description: string | null;
  sku: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  created_at?: string;
};
type AccountPayment = { amount: number; method: string; reference: string | null; created_at: string };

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
  credit_items: AccountItem[];
  credit_payments: AccountPayment[];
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
  layaway_items: AccountItem[];
  layaway_payments: AccountPayment[];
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
  const totalBalance = activeCredits.reduce((s, c) => s + Number(c.balance), 0);
  // Una cuenta visual por clienta, incluso cuando conserva créditos históricos separados.
  // Los abonos se distribuyen transaccionalmente desde Supabase por el saldo global.
  const accountCredit: Credit | null = activeCredits.length ? {
    ...activeCredits[0],
    total: activeCredits.reduce((n, c) => n + Number(c.total), 0),
    deposit: activeCredits.reduce((n, c) => n + Number(c.deposit), 0),
    paid: activeCredits.reduce((n, c) => n + Number(c.paid), 0),
    balance: totalBalance,
    purchase_date: activeCredits.reduce((v, c) => c.purchase_date < v ? c.purchase_date : v, activeCredits[0].purchase_date),
    due_date: activeCredits.reduce((v, c) => c.due_date < v ? c.due_date : v, activeCredits[0].due_date),
    credit_items: activeCredits.flatMap((c) => c.credit_items),
    credit_payments: activeCredits.flatMap((c) => c.credit_payments),
  } : null;

  const activeLayaways = layaways.filter((l) => l.status === "active");
  const layawayBalance = activeLayaways.reduce((s, l) => s + Number(l.balance), 0);

  // Se incluyen apartados y créditos identificados, NO las ventas de mostrador sin clienta.
  const orders = [
    ...initialCredits.filter((c) => c.status !== "cancelled").map((c) => ({ date: c.purchase_date, total: Number(c.total) })),
    ...layaways.filter((l) => l.status !== "cancelled").map((l) => ({ date: l.created_at, total: Number(l.total) })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const now = Date.now();
  const in90Days = orders.filter((o) => now - new Date(o.date).getTime() <= 90 * 86400000).length;
  const frequency = in90Days >= 3 ? "Frecuente" : in90Days >= 2 ? "Recurrente" : orders.length > 0 ? "Ocasional" : "Sin operaciones";
  const daysBetween = orders.length >= 2
    ? Math.round((new Date(orders[orders.length - 1].date).getTime() - new Date(orders[0].date).getTime()) / ((orders.length - 1) * 86400000))
    : null;
  const amountPurchased = orders.reduce((sum, order) => sum + order.total, 0);
  const nonActiveCredits = initialCredits.filter((c) => c.status !== "active");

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
                  <a href={"tel:" + customer.phone.replace(/[^+0-9]/g, "")} className="hover:underline">{customer.phone}</a>
                </span>
              )}
              {customer.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3 h-3" />
                  {customer.email}
                </span>
              )}
            </div>
            {!customer.phone && <p className="mt-1 text-xs text-[#C67B5C]">Sin teléfono registrado; puedes agregarlo desde Clientes.</p>}
            {customer.notes && (
              <p className="text-xs text-[#82786E] mt-2 italic">{customer.notes}</p>
            )}
          </div>
          <button
            onClick={() => setShowCreditForm(true)}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            {accountCredit ? "Agregar productos al crédito" : "Abrir crédito"}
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
            {activeCredits.length > 0 ? "1 cuenta activa" : "Sin créditos activos"}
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

      {/* Frecuencia basada exclusivamente en movimientos vinculados a este perfil. */}
      <div className="mb-6 rounded-xl border border-[#E8DFD3] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">Actividad de la clienta</h2>
          <span className="rounded-full bg-[#B69A67]/10 px-3 py-1 text-xs font-semibold text-[#8C7049]">{frequency}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Metric label="Operaciones registradas" value={String(orders.length)} />
          <Metric label="Últimos 90 días" value={String(in90Days)} />
          <Metric label="Importe acumulado" value={currency(amountPurchased)} />
          <Metric label="Intervalo promedio" value={daysBetween === null ? "Sin datos" : daysBetween + " días"} />
        </div>
        <p className="mt-3 text-[11px] text-[#82786E]">
          La etiqueta Frecuente corresponde a 3 o más apartados/créditos en 90 días.
          El intervalo es el promedio entre operaciones registradas, no una predicción de compra.
          No incluye ventas de mostrador sin clienta asociada.
        </p>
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
            {accountCredit && (
              <>
                <CreditCard
                  credit={accountCredit}
                  onPayment={() => setPaymentFor(accountCredit)}
                  onCancel={activeCredits.length === 1 ? () => setCancelFor(activeCredits[0]) : undefined}
                />
                <CreditStatementShareButton
                  customerId={customer.id}
                  label="Compartir imagen del estado de cuenta"
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#B69A67]/40 bg-[#B69A67]/10 px-3 py-2 text-xs font-semibold text-[#8C7049] transition-colors hover:bg-[#B69A67]/20"
                />
              </>
            )}
            {activeCredits.length > 1 && (
              <p className="rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] p-3 text-xs text-[#82786E]">
                La cuenta reúne {activeCredits.length} créditos anteriores. El abono se descuenta del saldo general;
                la cancelación individual está desactivada para proteger la contabilidad histórica.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Historial de créditos no activos */}
      {nonActiveCredits.length > 0 && (
        <div className="mb-6">
          <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-3">
            Historial de créditos
          </h2>
          <div className="space-y-2">
            {nonActiveCredits.map((c) => (
              <div key={c.id} className="space-y-2">
                <AccountHistoryCard
                  folio={c.folio} date={c.purchase_date}
                  dueDate={c.due_date} status={c.status} total={c.total}
                  deposit={c.deposit} paid={c.paid} balance={c.balance}
                  items={c.credit_items} payments={c.credit_payments}
                />
                {c.status === "paid" && (
                  <CreditStatementShareButton
                    customerId={customer.id}
                    creditId={c.id}
                    label="Compartir comprobante liquidado"
                  />
                )}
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
              <AccountHistoryCard
                key={l.id} folio={l.folio} date={l.created_at}
                dueDate={l.due_date} status={l.status} total={l.total}
                deposit={l.deposit} paid={l.paid} balance={l.balance}
                items={l.layaway_items} payments={l.layaway_payments}
              />
            ))}
          </div>
        </div>
      )}

      {showCreditForm && (
        <NewCreditModal
          customer={customer}
          variants={variants}
          currentBalance={totalBalance}
          onClose={() => setShowCreditForm(false)}
        />
      )}

      {paymentFor && (
        <CreditPaymentModal
          creditId={paymentFor.id}
          customerId={customer.id}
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
  onCancel?: () => void;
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

      <details className="mb-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] p-3">
        <summary className="cursor-pointer text-xs font-medium text-[#8C7049]">Ver desglose de la cuenta y abonos</summary>
        <AccountBreakdown total={credit.total} deposit={credit.deposit} paid={credit.paid}
          balance={credit.balance} items={credit.credit_items} payments={credit.credit_payments} />
      </details>

      <div className="flex gap-2">
        <button
          onClick={onPayment}
          className="flex-1 h-9 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-xs font-medium transition-colors"
        >
          Registrar abono
        </button>
        {onCancel && (
          <button
            onClick={onCancel}
            className="h-9 px-3 rounded-lg border border-[#E8DFD3] text-[#C67B5C] text-xs font-medium hover:bg-[#C67B5C]/10 transition-colors"
          >
            Cancelar
          </button>
        )}
      </div>
    </div>
  );
}


const currency = (value: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number(value) || 0);
const displayDate = (value: string) =>
  new Date(value.length === 10 ? value + "T12:00:00" : value)
    .toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });
const paymentMethods: Record<string, string> = {
  cash: "Efectivo", transfer: "Transferencia", card: "Tarjeta", other: "Otro",
};

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-[#F8F6F2] p-3">
    <p className="text-[10px] leading-tight text-[#82786E]">{label}</p>
    <p className="mt-2 text-sm font-semibold text-[#292725]">{value}</p>
  </div>;
}

function AccountBreakdown({ total, deposit, paid, balance, items, payments }: {
  total: number; deposit: number; paid: number; balance: number;
  items: AccountItem[]; payments: AccountPayment[];
}) {
  return <div className="mt-3 space-y-3 border-t border-[#E8DFD3] pt-3 text-xs">
    <p className="font-semibold text-[#82786E]">Productos</p>
    {(items || []).map((item, i) => (
      <div key={i} className="flex justify-between gap-3">
        <div className="min-w-0 text-[#82786E]">
          <p className="break-words font-medium text-[#292725]">{item.product_name}</p>
          <p>{item.variant_description || item.sku}</p>
          <p>{item.quantity} × {currency(item.unit_price)}</p>
          {item.created_at && <p>Agregado: {displayDate(item.created_at)}</p>}
        </div>
        <span className="shrink-0 font-medium">{currency(item.line_total)}</span>
      </div>
    ))}
    <div className="space-y-1 border-t border-[#E8DFD3] pt-2">
      <div className="flex justify-between"><span>Total</span><strong>{currency(total)}</strong></div>
      <div className="flex justify-between"><span>Anticipo inicial</span><span>{currency(deposit)}</span></div>
      <div className="flex justify-between"><span>Abonos posteriores</span><span>{currency(Math.max(0, Number(paid) - Number(deposit)))}</span></div>
      <div className="flex justify-between"><span>Total abonado</span><strong>{currency(paid)}</strong></div>
      <div className="flex justify-between font-semibold text-[#8C7049]"><span>Saldo pendiente</span><span>{currency(balance)}</span></div>
    </div>
    <div className="border-t border-[#E8DFD3] pt-2">
      <p className="mb-2 font-semibold text-[#82786E]">Historial de pagos</p>
      {(payments || []).length ? [...payments].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((payment, i) => (
        <div key={i} className="mb-1 flex justify-between gap-2">
          <span className="text-[#82786E]">{displayDate(payment.created_at)} · {paymentMethods[payment.method] || payment.method}</span>
          <span className="shrink-0">{currency(payment.amount)}</span>
        </div>
      )) : <p className="text-[#82786E]">Sin pagos registrados</p>}
    </div>
  </div>;
}

function AccountHistoryCard({ folio, date, dueDate, status, total, deposit, paid, balance, items, payments }: {
  folio: string; date: string; dueDate: string | null; status: string;
  total: number; deposit: number; paid: number; balance: number;
  items: AccountItem[]; payments: AccountPayment[];
}) {
  const label: Record<string,string> = {
    active: "Activo", paid: "Liquidado", delivered: "Entregado", cancelled: "Cancelado",
  };
  return <details className="rounded-xl border border-[#E8DFD3] bg-white p-4">
    <summary className="cursor-pointer">
      <div className="inline-flex w-[95%] items-center justify-between gap-3 align-middle">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#292725]">{folio}</p>
          <p className="mt-1 text-[11px] text-[#82786E]">Compra: {displayDate(date)}{dueDate ? " · Vence: " + displayDate(dueDate) : ""}</p>
          <p className="mt-1 text-[11px] font-medium text-[#8C7049]">{label[status] || status}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold text-[#292725]">{currency(total)}</p>
          <p className="text-[10px] text-[#82786E]">Saldo: {currency(balance)}</p>
        </div>
      </div>
    </summary>
    <AccountBreakdown total={total} deposit={deposit} paid={paid} balance={balance} items={items} payments={payments} />
  </details>;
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
