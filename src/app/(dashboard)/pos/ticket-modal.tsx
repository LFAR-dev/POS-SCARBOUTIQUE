"use client";

import { useState } from "react";
import { Check, Printer, MessageCircle, X, Loader2 } from "lucide-react";
import { shareTicketPDF } from "@/lib/share-ticket";
import { generateTicketPDF } from "@/lib/ticket-pdf";
import { playSaleSound } from "@/lib/sounds";

type Props = {
  sale: any;
  settings: any;
  onClose: () => void;
};

export function TicketModal({ sale, settings, onClose }: Props) {
  const [sharing, setSharing] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const saleData = sale?.sale;
  const folio = sale?.folio ?? saleData?.folio ?? "—";
  const total = Number(sale?.total ?? saleData?.total ?? 0);
  const change = Number(sale?.change ?? 0);

  function buildTicketData() {
    const items = (saleData?.sale_items ?? []).map((it: any) => ({
      name: it.product_name,
      variant: it.variant_description ?? "",
      sku: it.sku,
      qty: it.quantity,
      unitPrice: Number(it.unit_price),
      lineTotal: Number(it.line_total),
    }));

    const payments = (saleData?.payments ?? []).map((p: any) => ({
      method: p.method,
      amount: Number(p.amount),
    }));

    const cashReceived = payments
      .filter((p: any) => p.method === "cash")
      .reduce((s: number, p: any) => s + p.amount, 0);

    return {
      business: {
        name: settings?.business_name ?? "Scarlett Boutique",
        tagline: settings?.tagline ?? null,
        address: settings?.address ?? null,
        phone: settings?.phone ?? null,
        email: settings?.email ?? null,
        rfc: settings?.rfc ?? null,
        footer: settings?.ticket_footer ?? null,
        policies: settings?.ticket_policies ?? null,
        logoUrl: settings?.logo_url ?? null,
        showLogo: settings?.ticket_show_logo ?? true,
        ivaEnabled: settings?.ticket_iva_enabled ?? false,
        ivaRate: Number(settings?.ticket_iva_rate ?? 16),
        instagram: settings?.social_instagram ?? null,
        facebook: settings?.social_facebook ?? null,
        whatsapp: settings?.whatsapp_phone ?? null,
      },
      sale: {
        folio,
        date: new Date().toLocaleString("es-MX", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        userName: "Scarlett",
        items,
        subtotal: Number(saleData?.subtotal ?? total),
        discount: Number(saleData?.discount ?? 0),
        total,
        payments,
        cashReceived,
        change,
      },
    };
  }

  async function handlePrint() {
    try {
      const doc = await generateTicketPDF(buildTicketData());
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      const w = window.open(url, "_blank");
      if (w) {
        w.focus();
      } else {
        // Si el navegador bloquea la ventana, descargar
        const link = document.createElement("a");
        link.href = url;
        link.download = `ticket-${folio}.pdf`;
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (err) {
      console.error(err);
    }
  }

  async function handleShareWhatsApp() {
    setSharing(true);
    setShareMsg(null);
    const result = await shareTicketPDF(buildTicketData());
    setSharing(false);
    if (!result.success && result.error) {
      setShareMsg(result.error);
    } else if (result.error) {
      setShareMsg(result.error);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292725]/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-2xl border border-[#E8DFD3] shadow-xl max-h-[95dvh] overflow-y-auto"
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
            ${total.toFixed(2)}
          </p>
          {change > 0 && (
            <p className="text-xs text-[#7D8F6B] mt-1">
              Cambio: ${change.toFixed(2)}
            </p>
          )}
        </div>

        <div className="p-5 space-y-2">
          <button
            onClick={handlePrint}
            className="w-full h-11 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] transition-colors inline-flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Ver / Imprimir ticket
          </button>
          <button
            onClick={handleShareWhatsApp}
            disabled={sharing}
            className="w-full h-11 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {sharing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Preparando PDF...
              </>
            ) : (
              <>
                <MessageCircle className="w-4 h-4" />
                Compartir por WhatsApp
              </>
            )}
          </button>
          {shareMsg && (
            <p className="text-xs text-[#82786E] text-center">{shareMsg}</p>
          )}
          <button
            onClick={() => {
              playSaleSound();
              onClose();
            }}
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
