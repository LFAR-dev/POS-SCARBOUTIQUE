import { generateTicketPDF, type TicketData } from "./ticket-pdf";
import { generateTicketImage } from "./ticket-image";

type ShareResult = {
  success: boolean;
  error?: string;
  method?: "share" | "download";
};

async function tryShareFile(
  file: File,
  title: string,
  text: string
): Promise<ShareResult | null> {
  if (
    typeof navigator !== "undefined" &&
    "canShare" in navigator &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file], title, text });
      return { success: true, method: "share" };
    } catch (err: any) {
      if (err.name === "AbortError") {
        return { success: false, error: "Compartir cancelado" };
      }
      return null;
    }
  }
  return null;
}

function downloadBlob(blob: Blob, filename: string): ShareResult {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return { success: true, method: "download" };
}

export async function shareTicketPDF(data: TicketData): Promise<ShareResult> {
  try {
    const doc = await generateTicketPDF(data);
    const blob = doc.output("blob");
    const filename = `ticket-${data.sale.folio}.pdf`;
    const file = new File([blob], filename, { type: "application/pdf" });

    const shared = await tryShareFile(
      file,
      `Ticket ${data.sale.folio}`,
      `Ticket de compra - ${data.business.name}`
    );
    if (shared) return shared;

    return {
      ...downloadBlob(blob, filename),
      error:
        "Tu navegador no soporta compartir directamente. El PDF se descargó.",
    };
  } catch (err: any) {
    console.error("shareTicketPDF error:", err);
    return { success: false, error: "No se pudo generar el ticket" };
  }
}

export async function shareTicketImage(data: TicketData): Promise<ShareResult> {
  try {
    const dataUrl = await generateTicketImage(data);
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const filename = `ticket-${data.sale.folio}.png`;
    const file = new File([blob], filename, { type: "image/png" });

    const shared = await tryShareFile(
      file,
      `Ticket ${data.sale.folio}`,
      `Ticket de compra - ${data.business.name}`
    );
    if (shared) return shared;

    return {
      ...downloadBlob(blob, filename),
      error:
        "Tu navegador no soporta compartir directamente. La imagen se descargó.",
    };
  } catch (err: any) {
    console.error("shareTicketImage error:", err);
    return { success: false, error: "No se pudo generar la imagen del ticket" };
  }
}

export async function downloadTicketImage(data: TicketData): Promise<void> {
  const dataUrl = await generateTicketImage(data);
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  downloadBlob(blob, `ticket-${data.sale.folio}.png`);
}
