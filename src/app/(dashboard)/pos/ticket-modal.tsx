"use client";

import { useState } from "react";
import {
  Check,
  Printer,
  MessageCircle,
  X,
  Loader2,
  ImageIcon,
} from "lucide-react";
import { shareTicketPDF, shareTicketImage } from "@/lib/share-ticket";
import { generateTicketPDF } from "@/lib/ticket-pdf";
import { playSaleSound } from "@/lib/sounds";

type Props = {
  sale: any;
  settings: any;
  onClose: () => void;
};

export function TicketModal({ sale, settings, onClose }: Props) {
  const [action, setAction] = useState<
    null | "pdf" | "image" | "print"
  >(null);
  const [msg, setMsg] = useState<string | null>(null);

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
        fontScale: Number(settings?.ticket_font_scale ?? 1),
        imageScale: Number(settings?.ticket_image_scale ?? 1),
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
    setMsg(null);
    setAction("print");
    try {
      const doc = await generateTicketPDF(buildTicketData());
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      const w = window.open(url, "_blank");
      if (w) {
        w.focus();
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = `ticket-${folio}.pdf`;
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (err) {
      console.error(err);
      setMsg("No se pudo generar el PDF");
    } finally {
      setAction(null);
    }
  }

  async function handleSharePDF() {
    setMsg(null);
    setAction("pdf");
    const result = await shareTicketPDF(buildTicketData());
    setAction(null);
    if (result.error) setMsg(result.error);
  }

  async function handleShareImage() {
    setMsg(null);
    setAction("image");
    const result = await shareTicketImage(buildTicketData());
    setAction(null);
    if (result.error) setMsg(result.error);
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
            disabled={action !== null}
            className="w-full h-11 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {action === "print" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Printer className="w-4 h-4" />
            )}
            Ver / Imprimir ticket
          </button>

          <button
            onClick={handleSharePDF}
            disabled={action !== null}
            className="w-full h-11 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {action === "pdf" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <MessageCircle className="w-4 h-4" />
            )}
            Enviar como PDF
          </button>

          <button
            onClick={handleShareImage}
            disabled={action !== null}
            className="w-full h-11 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {action === "image" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ImageIcon className="w-4 h-4" />
            )}
            Enviar como imagen
          </button>

          {msg && (
            <p className="text-xs text-[#82786E] text-center pt-1">{msg}</p>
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
