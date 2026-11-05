import { generateTicketPDF, type TicketData } from "./ticket-pdf";

export async function shareTicketPDF(
  data: TicketData
): Promise<{ success: boolean; error?: string; method?: "share" | "download" }> {
  try {
    const doc = await generateTicketPDF(data);
    const blob = doc.output("blob");
    const filename = `ticket-${data.sale.folio}.pdf`;
    const file = new File([blob], filename, { type: "application/pdf" });

    // Verificar si el navegador soporta Web Share API con archivos
    const canShareFiles =
      typeof navigator !== "undefined" &&
      "canShare" in navigator &&
      navigator.canShare({ files: [file] });

    if (canShareFiles) {
      try {
        await navigator.share({
          files: [file],
          title: `Ticket ${data.sale.folio}`,
          text: `Ticket de compra - ${data.business.name}`,
        });
        return { success: true, method: "share" };
      } catch (err: any) {
        // Si el usuario cancela, no es error
        if (err.name === "AbortError") {
          return { success: false, error: "Compartir cancelado" };
        }
        // Si falla el share, caer al fallback de descarga
      }
    }

    // Fallback universal: descargar el PDF
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(url), 10000);

    return {
      success: true,
      method: "download",
      error: canShareFiles
        ? undefined
        : "Tu navegador no soporta compartir directamente. El PDF se descargó.",
    };
  } catch (err: any) {
    console.error("shareTicketPDF error:", err);
    return { success: false, error: "No se pudo generar el ticket" };
  }
}
