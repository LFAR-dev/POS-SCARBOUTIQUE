"use client";
import { playSaleSound } from "@/lib/sounds";

import { useState, useTransition } from "react";
import { X, Loader2, Check, DollarSign, CreditCard, ArrowRight } from "lucide-react";
import { processSale } from "./actions";
import { useCartStore } from "@/lib/store/cart-store";

type Props = {
  onClose: () => void;
  onSuccess: (sale: any) => void;
};

type Method = "cash" | "card" | "transfer";

const METHODS: { value: Method; label: string; icon: any }[] = [
  { value: "cash", label: "Efectivo", icon: DollarSign },
  { value: "card", label: "Tarjeta", icon: CreditCard },
  { value: "transfer", label: "Transferencia", icon: ArrowRight },
];

export function PaymentModal({ onClose, onSuccess }: Props) {
  const { items, discount, clear } = useCartStore();
  const [method, setMethod] = useState<Method>("cash");
  const [cashReceived, setCashReceived] = useState<string>("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const total = Math.max(0, subtotal - discount);
  const cashNum = parseFloat(cashReceived) || 0;
  const change = Math.max(0, cashNum - total);
  const enoughCash = method !== "cash" || cashNum >= total;

  function handleSubmit() {
    setError(null);

    if (method === "cash" && !enoughCash) {
      setError("El efectivo recibido es insuficiente");
      return;
    }

    const payments = [
      {
        method,
        amount: total,
        cash_received: method === "cash" ? cashNum : undefined,
        change_given: method === "cash" ? change : undefined,
        reference: reference.trim() || undefined,
      },
    ];

    startTransition(async () => {
      const result = await processSale({
        items: items.map((i) => ({
          variant_id: i.variantId,
          quantity: i.quantity,
        })),
        payments,
        discount,
        idempotency_key: idempotencyKey,
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      clear();
      onSuccess(result);
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292725]/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#E8DFD3] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#E8DFD3]">
          <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
            Cobrar venta
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#82786E] hover:bg-[#F0EBE3]"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-center py-3 rounded-lg bg-[#F8F6F2] border border-[#E8DFD3]">
            <p className="text-xs text-[#82786E] uppercase tracking-wider">
              Total a cobrar
            </p>
            <p className="font-[family-name:var(--font-playfair)] text-3xl text-[#292725] mt-1">
              ${total.toFixed(2)}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-2 uppercase tracking-wider">
              Método de pago
            </label>
            <div className="grid grid-cols-3 gap-2">
              {METHODS.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setMethod(m.value)}
                    className={`h-16 rounded-lg border flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
                      method === m.value
                        ? "border-[#B69A67] bg-[#B69A67]/10 text-[#B69A67]"
                        : "border-[#E8DFD3] text-[#82786E] hover:bg-[#F0EBE3]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {method === "cash" && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                  Efectivo recibido
                </label>
                <input
                  type="number"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                  className="w-full h-12 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-lg font-medium focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                />
              </div>

              {cashNum > 0 && (
                <div
                  className={`p-3 rounded-lg border text-center ${
                    change > 0
                      ? "bg-[#7D8F6B]/10 border-[#7D8F6B]/30"
                      : "bg-[#B69A67]/10 border-[#B69A67]/30"
                  }`}
                >
                  <p className="text-xs text-[#82786E] uppercase tracking-wider">
                    Cambio
                  </p>
                  <p
                    className={`font-[family-name:var(--font-playfair)] text-2xl mt-1 ${
                      change > 0 ? "text-[#7D8F6B]" : "text-[#B69A67]"
                    }`}
                  >
                    ${change.toFixed(2)}
                  </p>
                </div>
              )}
            </>
          )}

          {(method === "card" || method === "transfer") && (
            <div>
              <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                Referencia (opcional)
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Folio o últimos 4 dígitos"
                className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
              {error}
            </div>
          )}
        </div>

        <div className="p-5 border-t border-[#E8DFD3]">
          <button
            onClick={handleSubmit}
            disabled={isPending || !enoughCash}
            className="w-full h-12 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Procesando...
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                Confirmar cobro
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
