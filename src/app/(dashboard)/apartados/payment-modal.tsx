"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2, Check } from "lucide-react";
import { registerLayawayPayment } from "./actions";

type Props = {
  layawayId: string;
  folio: string;
  balance: number;
  onClose: () => void;
};

export function LayawayPaymentModal({ layawayId, folio, balance, onClose }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [amount, setAmount] = useState(balance.toString());
  const [method, setMethod] = useState<"cash" | "card" | "transfer">("cash");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);

  const amountNum = parseFloat(amount) || 0;
  const newBalance = Math.max(0, balance - amountNum);

  function handleSubmit() {
    setError(null);
    if (amountNum <= 0) {
      setError("El monto debe ser mayor a cero");
      return;
    }
    if (amountNum > balance) {
      setError(`El abono no puede exceder el saldo ($${balance.toFixed(2)})`);
      return;
    }

    startTransition(async () => {
      const result = await registerLayawayPayment(
        layawayId,
        amountNum,
        method,
        reference.trim() || null
      );
      if (result.error) {
        setError(result.error);
      } else {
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
            <p className="text-xs text-[#82786E] mt-0.5">Folio {folio}</p>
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
            <p className="text-xs text-[#82786E] uppercase tracking-wider">
              Saldo pendiente
            </p>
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
                {m === "cash" ? "Efectivo" : m === "card" ? "Tarjeta" : "Transf."}
              </button>
            ))}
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
            <div className="p-3 rounded-lg bg-[#7D8F6B]/10 border border-[#7D8F6B]/30 flex justify-between text-sm">
              <span className="text-[#82786E]">Nuevo saldo</span>
              <span className="font-medium text-[#7D8F6B]">${newBalance.toFixed(2)}</span>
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
