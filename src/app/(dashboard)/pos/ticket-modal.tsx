"use client";

import { Check, Printer, MessageCircle, X } from "lucide-react";

type Props = {
  sale: any;
  onClose: () => void;
};

export function TicketModal({ sale, onClose }: Props) {
  const folio = sale?.folio ?? sale?.sale?.folio ?? "—";
  const total = sale?.total ?? sale?.sale?.total ?? 0;
  const change = sale?.change ?? 0;

  function handlePrint() {
    window.print();
  }

  function handleWhatsApp() {
    const text = `Scarlett Boutique My Style%0A%0AFolio: ${folio}%0ATotal: $${Number(total).toFixed(2)}%0A${change > 0 ? `Cambio: $${Number(change).toFixed(2)}` : ""}%0A%0AGracias por tu compra.`;
    window.open(`https://wa.me/?text=${text}`, "_blank");
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292725]/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-2xl border border-[#E8DFD3] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 text-center border-b border-[#E8DFD3]">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#7D8F6B]/10 mb-3">
            <Check className="w-7 h-7 text-[#7D8F6B]" />
          </div>
          <h3 className="font-[family-name:var(--font-playfair)] text-xl text-[#292725]">
            Venta completada
          </h3>
          <p className="text-xs text-[#82786E] mt-1">Folio {folio}</p>
          <p className="font-[family-name:var(--font-playfair)] text-3xl text-[#292725] mt-3">
            ${Number(total).toFixed(2)}
          </p>
          {change > 0 && (
            <p className="text-xs text-[#7D8F6B] mt-1">
              Cambio: ${Number(change).toFixed(2)}
            </p>
          )}
        </div>

        <div className="p-5 space-y-2">
          <button
            onClick={handlePrint}
            className="w-full h-11 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] transition-colors inline-flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Imprimir ticket
          </button>
          <button
            onClick={handleWhatsApp}
            className="w-full h-11 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] transition-colors inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            Compartir por WhatsApp
          </button>
          <button
            onClick={onClose}
            className="w-full h-11 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors inline-flex items-center justify-center gap-2"
          >
            <X className="w-4 h-4" />
            Nueva venta
          </button>
        </div>
      </div>
    </div>
  );
}
