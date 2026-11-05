import { generateTicketPDF, type TicketData } from "./ticket-pdf";

export async function shareTicketPDF(data: TicketData): Promise<{ success: boolean; error?: string }> {
  try {
    const doc = await generateTicketPDF(data);
    const blob = doc.output("blob");
    const file = new File([blob], `ticket-${data.sale.folio}.pdf`, {
      type: "application/pdf",
    });

    // Verificar si el navegador soporta compartir archivos
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: `Ticket ${data.sale.folio}`,
        text: `Ticket de compra - ${data.business.name}`,
      });
      return { success: true };
    } else {
      // Fallback: descargar el PDF
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ticket-${data.sale.folio}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      return {
        success: true,
        error: "Tu navegador no soporta compartir directamente. El PDF se descargó.",
      };
    }
  } catch (err: any) {
    if (err.name === "AbortError") {
      return { success: false, error: "Compartir cancelado" };
    }
    return { success: false, error: "No se pudo compartir el ticket" };
  }
}
