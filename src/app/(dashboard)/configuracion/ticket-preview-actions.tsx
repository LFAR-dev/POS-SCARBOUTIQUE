"use client";

import { useState } from "react";
import { Download, Loader2, Printer } from "lucide-react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

type Props = { settings: any };

function getTicketElement(): HTMLElement | null {
  const previews = document.querySelectorAll(".font-mono");
  for (const el of previews) {
    if (el.textContent?.includes("V-0000000123")) {
      return el as HTMLElement;
    }
  }
  return null;
}

export function TicketPreviewActions({ settings }: Props) {
  const [loading, setLoading] = useState<"pdf" | "image" | "print" | null>(null);

  async function captureTicket(scale = 4): Promise<HTMLCanvasElement | null> {
    const element = getTicketElement();
    if (!element) return null;

    return await html2canvas(element, {
      scale,
      backgroundColor: "#FFFFFF",
      logging: false,
      useCORS: true,
      allowTaint: false,
      windowWidth: element.scrollWidth,
      windowHeight: element.scrollHeight,
    });
  }

  async function handlePDF() {
    setLoading("pdf");
    try {
      const canvas = await captureTicket(4);
      if (!canvas) return;

      const imgData = canvas.toDataURL("image/png", 1.0);
      const pdfWidth = 58;
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      const doc = new jsPDF({
        unit: "mm",
        format: [pdfWidth, pdfHeight],
        orientation: "portrait",
        compress: true,
        precision: 2,
      });

      doc.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight, undefined, "FAST");
      doc.save(`ticket-prueba-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (err) {
      console.error("Error generando PDF:", err);
    } finally {
      setLoading(null);
    }
  }

  async function handleImage() {
    setLoading("image");
    try {
      const canvas = await captureTicket(4);
      if (!canvas) return;

      // Asegurar calidad máxima
      const link = document.createElement("a");
      link.download = `ticket-prueba-${new Date().toISOString().slice(0, 10)}.png`;
      link.href = canvas.toDataURL("image/png", 1.0);
      link.click();
    } catch (err) {
      console.error("Error generando imagen:", err);
    } finally {
      setLoading(null);
    }
  }

  async function handlePrint() {
    setLoading("print");
    try {
      const canvas = await captureTicket(4);
      if (!canvas) return;

      const imgData = canvas.toDataURL("image/png", 1.0);
      const pdfWidth = 58;
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      const doc = new jsPDF({
        unit: "mm",
        format: [pdfWidth, pdfHeight],
        orientation: "portrait",
        precision: 2,
      });

      doc.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight, undefined, "FAST");
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      const w = window.open(url, "_blank");
      if (w) w.focus();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      console.error("Error imprimiendo:", err);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={handlePDF}
          disabled={loading !== null}
          className="h-10 rounded-lg bg-[#292725] hover:bg-[#3a3735] text-white text-xs font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
        >
          {loading === "pdf" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          Descargar PDF
        </button>
        <button
          onClick={handleImage}
          disabled={loading !== null}
          className="h-10 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-xs font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
        >
          {loading === "image" ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          Descargar PNG 4K
        </button>
      </div>
      <button
        onClick={handlePrint}
        disabled={loading !== null}
        className="w-full h-10 rounded-lg border border-[#E8DFD3] text-[#82786E] text-xs font-medium hover:bg-[#F0EBE3] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
      >
        {loading === "print" ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Printer className="w-3.5 h-3.5" />
        )}
        Imprimir ticket
      </button>
      <p className="text-[10px] text-[#82786E] text-center pt-1">
        Ticket con datos de ejemplo para probar el diseño
      </p>
    </div>
  );
}
