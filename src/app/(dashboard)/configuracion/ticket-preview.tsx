"use client";

import { useEffect, useState } from "react";
import { generateTicketPDF } from "@/lib/ticket-pdf";
import { Loader2 } from "lucide-react";

type Settings = {
  business_name: string;
  tagline: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  rfc: string | null;
  ticket_footer: string | null;
  ticket_policies: string | null;
  ticket_iva_enabled: boolean | null;
  ticket_iva_rate: number | null;
  ticket_show_logo: boolean | null;
  logo_url: string | null;
  social_instagram: string | null;
  social_facebook: string | null;
  whatsapp_phone: string | null;
};

export function TicketPreview({ settings }: { settings: Settings }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function generate() {
      setLoading(true);
      try {
        const doc = await generateTicketPDF({
          business: {
            name: settings.business_name || "Scarlett Boutique",
            tagline: settings.tagline,
            address: settings.address,
            phone: settings.phone,
            email: settings.email,
            rfc: settings.rfc,
            footer: settings.ticket_footer,
            policies: settings.ticket_policies,
            logoUrl: settings.logo_url,
            showLogo: settings.ticket_show_logo ?? true,
            ivaEnabled: settings.ticket_iva_enabled ?? false,
            ivaRate: Number(settings.ticket_iva_rate ?? 16),
            instagram: settings.social_instagram,
            facebook: settings.social_facebook,
            whatsapp: settings.whatsapp_phone,
          },
          sale: {
            folio: "V-0000000123",
            date: new Date().toLocaleString("es-MX", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            }),
            userName: "Aret Scarlett",
            items: [
              {
                name: "Blusa satinada manga larga",
                variant: "M / Negro",
                sku: "BLUS-MNEG-001",
                qty: 1,
                unitPrice: 450,
                lineTotal: 450,
              },
              {
                name: "Pantalón jogger",
                variant: "CH / Beige",
                sku: "PANT-CBEI-002",
                qty: 2,
                unitPrice: 380,
                lineTotal: 760,
              },
            ],
            subtotal: 1210,
            discount: 0,
            total: 1210,
            payments: [{ method: "cash", amount: 1210 }],
            cashReceived: 1500,
            change: 290,
          },
        });

        if (cancelled) return;

        // Convertir PDF a imagen para mostrar inline
        const pdfBlob = doc.output("blob");
        const url = URL.createObjectURL(pdfBlob);

        // Usar pdfjs para renderizar como imagen
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

        const pdf = await pdfjs.getDocument({ url }).promise;
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 2 });

        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        await page.render({ canvas, canvasContext: ctx, viewport }).promise;

        if (!cancelled) {
          setPreviewUrl(canvas.toDataURL("image/png"));
        }
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    generate();
    return () => {
      cancelled = true;
    };
  }, [settings]);

  return (
    <div className="bg-white rounded-2xl border border-[#E8DFD3] p-5">
      <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725] mb-1">
        Vista previa del ticket
      </h3>
      <p className="text-xs text-[#82786E] mb-4">
        Así se verá impreso o enviado por WhatsApp
      </p>

      <div className="bg-[#F8F6F2] rounded-lg p-3 flex justify-center min-h-[400px]">
        {loading ? (
          <div className="py-16">
            <Loader2 className="w-6 h-6 text-[#B69A67] animate-spin" />
          </div>
        ) : previewUrl ? (
          <div className="bg-white rounded shadow-md overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Vista previa del ticket"
              className="w-full max-w-[280px] h-auto block"
            />
          </div>
        ) : (
          <p className="text-xs text-[#82786E] py-8 text-center">
            No se pudo generar la vista previa
          </p>
        )}
      </div>
    </div>
  );
}
