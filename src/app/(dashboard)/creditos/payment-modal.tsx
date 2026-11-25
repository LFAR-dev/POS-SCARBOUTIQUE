"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2, Check, DollarSign, CreditCard, ArrowRight } from "lucide-react";
import { registerCreditPayment, registerCustomerCreditPayment } from "./actions";

type Props = {
  creditId: string;
  customerId?: string;
  folio: string;
  balance: number;
  onClose: () => void;
};

const METHODS = [
  { value: "cash", label: "Efectivo", icon: DollarSign },
  { value: "card", label: "Tarjeta", icon: CreditCard },
  { value: "transfer", label: "Transferencia", icon: ArrowRight },
] as const;

export function CreditPaymentModal({ creditId, customerId, folio, balance, onClose }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [amount, setAmount] = useState(balance.toFixed(2));
  const [method, setMethod] = useState<"cash" | "card" | "transfer">("cash");
  const [reference, setReference] = useState("");
  const [requestId] = useState(() => "CP-" + crypto.randomUUID());
  const [error, setError] = useState<string | null>(null);

  const amountNum = parseFloat(amount) || 0;
  const newBalance = Math.max(0, balance - amountNum);

  function handleSubmit() {
    setError(null);
    if (amountNum <= 0) return setError("El monto debe ser mayor a cero");
    if (amountNum > balance) return setError(`El abono no puede exceder el saldo ($${balance.toFixed(2)})`);

    startTransition(async () => {
      const result = customerId
        ? await registerCustomerCreditPayment(customerId, amountNum, method, reference.trim() || null, requestId)
        : await registerCreditPayment(creditId, amountNum, method, reference.trim() || null);
      if (result.error) setError(result.error);
      else {
        router.refresh();
        onClose();
      }
    });
  }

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
          <div>
            <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
              Registrar abono
            </h3>
            <p className="text-xs text-[#82786E] mt-0.5">{customerId ? "Abono al saldo general de la clienta" : "Folio " + folio}</p>
          </div>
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
            <p className="text-xs text-[#82786E] uppercase tracking-wider">Saldo pendiente</p>
            <p className="font-[family-name:var(--font-playfair)] text-2xl text-[#292725] mt-1">
              ${balance.toFixed(2)}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
              Monto del abono
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#82786E] text-lg">$</span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min="0"
                step="0.01"
                className="w-full h-14 pl-9 pr-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-lg font-medium focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
          </div>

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

          {amountNum > 0 && (
            <div className={`p-3 rounded-lg border flex justify-between text-sm ${
              newBalance === 0
                ? "bg-[#7D8F6B]/10 border-[#7D8F6B]/30"
                : "bg-[#F0EBE3] border-[#E8DFD3]"
            }`}>
              <span className="text-[#82786E]">
                {newBalance === 0 ? "Se liquida el crédito" : "Nuevo saldo"}
              </span>
              <span className={`font-medium ${newBalance === 0 ? "text-[#7D8F6B]" : "text-[#292725]"}`}>
                ${newBalance.toFixed(2)}
              </span>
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
            disabled={isPending}
            className="w-full h-12 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Registrar abono
          </button>
        </div>
      </div>
    </div>
  );
}
