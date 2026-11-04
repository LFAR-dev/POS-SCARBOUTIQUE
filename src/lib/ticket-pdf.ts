import jsPDF from "jspdf";

export type TicketData = {
  business: {
    name: string;
    tagline: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    rfc: string | null;
    footer: string | null;
    policies: string | null;
    logoUrl: string | null;
    showLogo: boolean;
    ivaEnabled: boolean;
    ivaRate: number;
    instagram: string | null;
    facebook: string | null;
    whatsapp: string | null;
  };
  sale: {
    folio: string;
    date: string;
    userName: string;
    items: {
      name: string;
      variant: string;
      sku: string;
      qty: number;
      unitPrice: number;
      lineTotal: number;
    }[];
    subtotal: number;
    discount: number;
    total: number;
    payments: { method: string; amount: number }[];
    cashReceived: number;
    change: number;
  };
};

const METHOD_LABEL: Record<string, string> = {
  cash: "Efectivo",
  card: "Tarjeta",
  transfer: "Transferencia",
  other: "Otro",
};

export async function generateTicketPDF(data: TicketData): Promise<jsPDF> {
  const doc = new jsPDF({
    unit: "mm",
    format: [80, 200],
  });

  const pageWidth = 80;
  const margin = 5;
  const contentWidth = pageWidth - margin * 2;
  let y = margin + 2;

  // Logo (si existe)
  if (data.business.showLogo && data.business.logoUrl) {
    try {
      const img = await loadImage(data.business.logoUrl);
      const logoSize = 15;
      const x = (pageWidth - logoSize) / 2;
      doc.addImage(img, "PNG", x, y, logoSize, logoSize);
      y += logoSize + 2;
    } catch {
      // Si falla cargar el logo, continúa sin él
    }
  }

  // Nombre del negocio
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(41, 39, 37);
  const nameLines = doc.splitTextToSize(data.business.name, contentWidth);
  doc.text(nameLines, pageWidth / 2, y, { align: "center" });
  y += nameLines.length * 4 + 1;

  // Tagline
  if (data.business.tagline) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(182, 154, 103);
    doc.text(data.business.tagline, pageWidth / 2, y, { align: "center" });
    y += 4;
  }

  // Datos del negocio
  doc.setFontSize(6.5);
  doc.setTextColor(130, 120, 110);
  if (data.business.address) {
    const lines = doc.splitTextToSize(data.business.address, contentWidth);
    doc.text(lines, pageWidth / 2, y, { align: "center" });
    y += lines.length * 3;
  }
  if (data.business.phone) {
    doc.text(`Tel: ${data.business.phone}`, pageWidth / 2, y, { align: "center" });
    y += 3;
  }
  if (data.business.rfc) {
    doc.text(`RFC: ${data.business.rfc}`, pageWidth / 2, y, { align: "center" });
    y += 3;
  }
  if (data.business.whatsapp) {
    doc.text(`WhatsApp: ${data.business.whatsapp}`, pageWidth / 2, y, { align: "center" });
    y += 3;
  }
  if (data.business.instagram) {
    doc.text(`IG: ${data.business.instagram}`, pageWidth / 2, y, { align: "center" });
    y += 3;
  }

  y += 2;

  // Separador
  doc.setDrawColor(200, 188, 175);
  doc.setLineWidth(0.2);
  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  // Info de la venta
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(41, 39, 37);
  doc.text(`Folio: ${data.sale.folio}`, margin, y);
  y += 3.5;
  doc.text(`Fecha: ${data.sale.date}`, margin, y);
  y += 3.5;
  doc.text(`Atendió: ${data.sale.userName}`, margin, y);
  y += 4;

  doc.line(margin, y, pageWidth - margin, y);
  y += 3;

  // Header de items
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.text("Cant", margin, y);
  doc.text("Descripción", margin + 8, y);
  doc.text("Importe", pageWidth - margin, y, { align: "right" });
  y += 3;
  doc.setFont("helvetica", "normal");

  // Items
  data.sale.items.forEach((item) => {
    const desc = `${item.name}${item.variant ? ` (${item.variant})` : ""}`;
    const descLines = doc.splitTextToSize(desc, contentWidth - 30);
    doc.text(String(item.qty), margin, y);
    doc.text(descLines, margin + 8, y);
    doc.text(item.lineTotal.toFixed(2), pageWidth - margin, y, { align: "right" });
    y += descLines.length * 3;
    // SKU
    doc.setFontSize(5.5);
    doc.setTextColor(130, 120, 110);
    doc.text(`SKU: ${item.sku} · $${item.unitPrice.toFixed(2)} c/u`, margin + 8, y);
    doc.setFontSize(6.5);
    doc.setTextColor(41, 39, 37);
    y += 3.5;
  });

  y += 1;
  doc.line(margin, y, pageWidth - margin, y);
  y += 3;

  // Totales
  doc.setFontSize(7);
  doc.text("Subtotal:", margin, y);
  doc.text(`$${data.sale.subtotal.toFixed(2)}`, pageWidth - margin, y, { align: "right" });
  y += 3.5;

  if (data.sale.discount > 0) {
    doc.setTextColor(198, 123, 92);
    doc.text("Descuento:", margin, y);
    doc.text(`-$${data.sale.discount.toFixed(2)}`, pageWidth - margin, y, { align: "right" });
    doc.setTextColor(41, 39, 37);
    y += 3.5;
  }

  if (data.business.ivaEnabled) {
    doc.setFontSize(6.5);
    doc.setTextColor(130, 120, 110);
    doc.text(`IVA incluido (${data.business.ivaRate}%):`, margin, y);
    doc.text(
      `$${(data.sale.total - data.sale.total / (1 + data.business.ivaRate / 100)).toFixed(2)}`,
      pageWidth - margin,
      y,
      { align: "right" }
    );
    y += 3.5;
    doc.setTextColor(41, 39, 37);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("TOTAL:", margin, y);
  doc.text(`$${data.sale.total.toFixed(2)}`, pageWidth - margin, y, { align: "right" });
  y += 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);

  // Pagos
  data.sale.payments.forEach((p) => {
    doc.text(`${METHOD_LABEL[p.method] ?? p.method}:`, margin, y);
    doc.text(`$${p.amount.toFixed(2)}`, pageWidth - margin, y, { align: "right" });
    y += 3.5;
  });

  if (data.sale.cashReceived > 0) {
    doc.text("Efectivo recibido:", margin, y);
    doc.text(`$${data.sale.cashReceived.toFixed(2)}`, pageWidth - margin, y, { align: "right" });
    y += 3.5;
    doc.setFont("helvetica", "bold");
    doc.text("Cambio:", margin, y);
    doc.text(`$${data.sale.change.toFixed(2)}`, pageWidth - margin, y, { align: "right" });
    y += 3.5;
    doc.setFont("helvetica", "normal");
  }

  y += 2;
  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  // Políticas
  if (data.business.policies) {
    doc.setFontSize(6);
    doc.setTextColor(130, 120, 110);
    doc.setFont("helvetica", "bold");
    doc.text("Políticas de cambio:", margin, y);
    y += 3;
    doc.setFont("helvetica", "normal");
    const policyLines = doc.splitTextToSize(data.business.policies, contentWidth);
    doc.text(policyLines, margin, y);
    y += policyLines.length * 2.8 + 2;
  }

  // Footer
  if (data.business.footer) {
    doc.setFontSize(7);
    doc.setTextColor(182, 154, 103);
    doc.setFont("helvetica", "bolditalic");
    const footerLines = doc.splitTextToSize(data.business.footer, contentWidth);
    doc.text(footerLines, pageWidth / 2, y, { align: "center" });
    y += footerLines.length * 3;
  }

  return doc;
}

function loadImage(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("No context"));
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = reject;
    img.src = url;
  });
}
