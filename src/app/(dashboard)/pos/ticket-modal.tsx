"use client";

import { useState, useRef, useEffect } from "react";
import {
  Check,
  Printer,
  MessageCircle,
  X,
  Loader2,
  ImageIcon,
} from "lucide-react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { TicketRenderer } from "./ticket-renderer";
import { playSaleSound } from "@/lib/sounds";

type Props = {
  sale: any;
  settings: any;
  onClose: () => void;
};

export function TicketModal({ sale, settings, onClose }: Props) {
  useEffect(() => {
    console.log("TICKET MODAL SALE:", JSON.stringify(sale, null, 2));
  }, [sale]);

  const [action, setAction] = useState<null | "pdf" | "image" | "print">(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const ticketRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<HTMLDivElement>(null);

  const folio = sale?.folio ?? sale?.sale?.folio ?? "—";
  const total = Number(sale?.total ?? sale?.sale?.total ?? 0);
  const change = Number(sale?.change ?? 0);

  // Esperar a que la imagen del logo cargue antes de permitir capturas
  useEffect(() => {
    if (!settings?.logo_url) {
      setReady(true);
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setReady(true);
    img.onerror = () => setReady(true); // Continuar aunque falle
    img.src = settings.logo_url;
  }, [settings?.logo_url]);

  async function captureTicket(scale = 4): Promise<HTMLCanvasElement | null> {
    const el = captureRef.current;
    if (!el) {
      console.error("No se encontró el elemento a capturar");
      return null;
    }

    // Esperar un frame para que el DOM esté listo
    await new Promise((r) => requestAnimationFrame(r));

    try {
      const canvas = await html2canvas(el, {
        scale,
        backgroundColor: "#FFFFFF",
        logging: false,
        useCORS: true,
        allowTaint: false,
        imageTimeout: 10000,
      });
      return canvas;
    } catch (err) {
      console.error("html2canvas error:", err);
      return null;
    }
  }

  async function buildPDF(): Promise<jsPDF | null> {
    const canvas = await captureTicket(4);
    if (!canvas) return null;

    const imgData = canvas.toDataURL("image/png", 1.0);
    const pdfWidth = 58;
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

    const doc = new jsPDF({
      unit: "mm",
      format: [pdfWidth, pdfHeight],
      orientation: "portrait",
      compress: true,
    });

    doc.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight, undefined, "FAST");
    return doc;
  }

  async function handlePrint() {
    if (!ready) {
      setMsg("Espera un momento...");
      return;
    }
    setMsg(null);
    setAction("print");
    try {
      const doc = await buildPDF();
      if (!doc) {
        setMsg("No se pudo generar el PDF");
        return;
      }
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      const w = window.open(url, "_blank");
      if (w) w.focus();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (err) {
      console.error(err);
      setMsg("No se pudo generar el PDF");
    } finally {
      setAction(null);
    }
  }

  async function handleSharePDF() {
    if (!ready) {
      setMsg("Espera un momento...");
      return;
    }
    setMsg(null);
    setAction("pdf");
    try {
      const doc = await buildPDF();
      if (!doc) {
        setMsg("No se pudo generar el PDF");
        return;
      }
      const blob = doc.output("blob");
      const filename = `ticket-${folio}.pdf`;
      const file = new File([blob], filename, { type: "application/pdf" });

      if (
        typeof navigator !== "undefined" &&
        "canShare" in navigator &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            files: [file],
            title: `Ticket ${folio}`,
            text: `Ticket de compra - ${settings?.business_name ?? "Scarlett Boutique"}`,
          });
        } catch (err: any) {
          if (err.name !== "AbortError") {
            setMsg("No se pudo compartir");
          }
        }
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        setMsg("El PDF se descargó");
      }
    } catch (err) {
      console.error(err);
      setMsg("No se pudo generar el PDF");
    } finally {
      setAction(null);
    }
  }

  async function handleShareImage() {
    if (!ready) {
      setMsg("Espera un momento...");
      return;
    }
    setMsg(null);
    setAction("image");
    try {
      const canvas = await captureTicket(4);
      if (!canvas) {
        setMsg("No se pudo generar la imagen");
        return;
      }
      const blob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png", 1.0)
      );
      if (!blob) {
        setMsg("No se pudo generar la imagen");
        return;
      }
      const filename = `ticket-${folio}.png`;
      const file = new File([blob], filename, { type: "image/png" });

      if (
        typeof navigator !== "undefined" &&
        "canShare" in navigator &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            files: [file],
            title: `Ticket ${folio}`,
            text: `Ticket de compra - ${settings?.business_name ?? "Scarlett Boutique"}`,
          });
        } catch (err: any) {
          if (err.name !== "AbortError") {
            setMsg("No se pudo compartir");
          }
        }
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        setMsg("La imagen se descargó");
      }
    } catch (err) {
      console.error(err);
      setMsg("No se pudo generar la imagen");
    } finally {
      setAction(null);
    }
  }

  return (
    <>
      {/*
        Ticket de captura: visible pero fuera de pantalla usando transform,
        para que html2canvas lo renderice correctamente.
      */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          opacity: 0,
          pointerEvents: "none",
          zIndex: -1,
          transform: "translateX(-200vw)",
        }}
        aria-hidden="true"
      >
        <div ref={captureRef}>
          <TicketRenderer ref={ticketRef} sale={sale} settings={settings} />
        </div>
      </div>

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
    </>
  );
}
