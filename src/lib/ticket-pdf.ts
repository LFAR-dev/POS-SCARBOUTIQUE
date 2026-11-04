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

/**
 * Diseño de ticket compatible con impresoras térmicas de 58 mm y 80 mm.
 * - Ancho de página: 58 mm (el más restrictivo).
 * - Contenido: 52 mm (deja 3 mm de margen por lado).
 * - En impresora de 80 mm, la app escala al imprimir o se ve centrado.
 */
const PAGE_WIDTH = 58;
const MARGIN = 3;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const CENTER_X = PAGE_WIDTH / 2;

const ACCENT: [number, number, number] = [182, 154, 103];
const TEXT_DARK: [number, number, number] = [41, 39, 37];
const TEXT_MUTED: [number, number, number] = [130, 120, 110];

export async function generateTicketPDF(data: TicketData): Promise<jsPDF> {
  const doc = new jsPDF({
    unit: "mm",
    format: [PAGE_WIDTH, 200],
    orientation: "portrait",
    compress: true,
  });

  let y = MARGIN + 2;

  // ===== LOGO =====
  if (data.business.showLogo && data.business.logoUrl) {
    try {
      const img = await loadImage(data.business.logoUrl);
      const logoSize = 14;
      const x = (PAGE_WIDTH - logoSize) / 2;
      doc.addImage(img, "PNG", x, y, logoSize, logoSize);
      y += logoSize + 2;
    } catch {
      /* skip */
    }
  }

  // ===== NOMBRE =====
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...TEXT_DARK);
  const nameLines = doc.splitTextToSize(
    data.business.name.toUpperCase(),
    CONTENT_WIDTH
  );
  doc.text(nameLines, CENTER_X, y, { align: "center" });
  y += nameLines.length * 4 + 0.5;

  // ===== TAGLINE =====
  if (data.business.tagline) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.setTextColor(...ACCENT);
    doc.text(data.business.tagline.toUpperCase(), CENTER_X, y, {
      align: "center",
      charSpace: 0.8,
    });
    y += 3.5;
  }

  // ===== DATOS DEL NEGOCIO =====
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5);
  doc.setTextColor(...TEXT_MUTED);

  if (data.business.address) {
    const lines = doc.splitTextToSize(data.business.address, CONTENT_WIDTH);
    doc.text(lines, CENTER_X, y, { align: "center" });
    y += lines.length * 2.6 + 0.3;
  }
  if (data.business.phone) {
    doc.text(`Tel: ${data.business.phone}`, CENTER_X, y, { align: "center" });
    y += 2.6;
  }
  if (data.business.whatsapp) {
    doc.text(`WhatsApp: ${data.business.whatsapp}`, CENTER_X, y, {
      align: "center",
    });
    y += 2.6;
  }
  if (data.business.instagram) {
    doc.text(data.business.instagram, CENTER_X, y, { align: "center" });
    y += 2.6;
  }
  if (data.business.rfc) {
    doc.text(`RFC: ${data.business.rfc}`, CENTER_X, y, { align: "center" });
    y += 2.6;
  }

  y += 1.5;
  dashedLine(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 3;

  // ===== INFO DE VENTA =====
  doc.setFontSize(6);
  doc.setTextColor(...TEXT_DARK);

  doc.setFont("helvetica", "bold");
  doc.text("Folio:", MARGIN, y);
  doc.setFont("helvetica", "normal");
  doc.text(data.sale.folio, PAGE_WIDTH - MARGIN, y, { align: "right" });
  y += 3;

  doc.setFont("helvetica", "bold");
  doc.text("Fecha:", MARGIN, y);
  doc.setFont("helvetica", "normal");
  doc.text(data.sale.date, PAGE_WIDTH - MARGIN, y, { align: "right" });
  y += 3;

  doc.setFont("helvetica", "bold");
  doc.text("Atendió:", MARGIN, y);
  doc.setFont("helvetica", "normal");
  const atendLines = doc.splitTextToSize(data.sale.userName, CONTENT_WIDTH / 2);
  doc.text(atendLines, PAGE_WIDTH - MARGIN, y, { align: "right" });
  y += Math.max(3, atendLines.length * 3);

  dashedLine(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 3;

  // ===== HEADER ITEMS =====
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text("CANT", MARGIN, y);
  doc.text("DESCRIPCIÓN", MARGIN + 8, y);
  doc.text("IMPORTE", PAGE_WIDTH - MARGIN, y, { align: "right" });
  y += 2.5;
  dashedLine(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 2.5;

  // ===== ITEMS =====
  doc.setTextColor(...TEXT_DARK);

  data.sale.items.forEach((item) => {
    doc.setFontSize(6);
    doc.setFont("helvetica", "bold");
    doc.text(String(item.qty), MARGIN, y);
    doc.setFont("helvetica", "normal");
    const descLines = doc.splitTextToSize(item.name, CONTENT_WIDTH - 22);
    doc.text(descLines, MARGIN + 8, y);
    doc.text(item.lineTotal.toFixed(2), PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    y += descLines.length * 2.8;

    if (item.variant) {
      doc.setFontSize(5);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(item.variant, MARGIN + 8, y);
      y += 2.4;
    }

    doc.setFontSize(5);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(`${item.sku} · $${item.unitPrice.toFixed(2)} c/u`, MARGIN + 8, y);
    y += 3.5;
    doc.setTextColor(...TEXT_DARK);
  });

  y += 0.5;
  dashedLine(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 3;

  // ===== TOTALES =====
  doc.setFontSize(6.5);
  doc.text("Subtotal", MARGIN, y);
  doc.text(`$${data.sale.subtotal.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
    align: "right",
  });
  y += 3;

  if (data.sale.discount > 0) {
    doc.setTextColor(198, 123, 92);
    doc.text("Descuento", MARGIN, y);
    doc.text(`-$${data.sale.discount.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    doc.setTextColor(...TEXT_DARK);
    y += 3;
  }

  if (data.business.ivaEnabled) {
    const ivaAmount =
      data.sale.total - data.sale.total / (1 + data.business.ivaRate / 100);
    doc.setFontSize(5.5);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(`IVA incluido (${data.business.ivaRate}%)`, MARGIN, y);
    doc.text(`$${ivaAmount.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    y += 2.8;
    doc.setTextColor(...TEXT_DARK);
  }

  y += 1;
  solidLine(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 3.5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("TOTAL", MARGIN, y);
  doc.text(`$${data.sale.total.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
    align: "right",
  });
  y += 4.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6);

  // ===== PAGOS =====
  data.sale.payments.forEach((p) => {
    doc.text(METHOD_LABEL[p.method] ?? p.method, MARGIN, y);
    doc.text(`$${p.amount.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    y += 3;
  });

  if (data.sale.cashReceived > 0) {
    doc.text("Recibido", MARGIN, y);
    doc.text(`$${data.sale.cashReceived.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    y += 3;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...ACCENT);
    doc.text("Cambio", MARGIN, y);
    doc.text(`$${data.sale.change.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    doc.setTextColor(...TEXT_DARK);
    doc.setFont("helvetica", "normal");
    y += 3.5;
  }

  dashedLine(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 4;

  // ===== POLÍTICAS =====
  if (data.business.policies) {
    doc.setFontSize(5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...TEXT_DARK);
    doc.text("POLÍTICAS DE CAMBIO", CENTER_X, y, {
      align: "center",
      charSpace: 0.3,
    });
    y += 2.8;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...TEXT_MUTED);
    const policyLines = doc.splitTextToSize(
      data.business.policies,
      CONTENT_WIDTH
    );
    doc.text(policyLines, CENTER_X, y, { align: "center" });
    y += policyLines.length * 2.3 + 2;
  }

  // ===== FOOTER =====
  if (data.business.footer) {
    doc.setFontSize(6);
    doc.setFont("helvetica", "bolditalic");
    doc.setTextColor(...ACCENT);
    const footerLines = doc.splitTextToSize(
      data.business.footer,
      CONTENT_WIDTH
    );
    doc.text(footerLines, CENTER_X, y, { align: "center" });
    y += footerLines.length * 3;
  }

  y += 2;

  // Ajustar alto final del PDF al contenido real
  (doc as any).internal.pageSize.height = y;

  return doc;
}

function dashedLine(doc: jsPDF, x1: number, y: number, x2: number) {
  doc.setDrawColor(220, 210, 200);
  doc.setLineWidth(0.1);
  const dashLength = 0.8;
  const gap = 0.8;
  let currentX = x1;
  while (currentX < x2) {
    doc.line(currentX, y, Math.min(currentX + dashLength, x2), y);
    currentX += dashLength + gap;
  }
}

function solidLine(doc: jsPDF, x1: number, y: number, x2: number) {
  doc.setDrawColor(200, 188, 175);
  doc.setLineWidth(0.25);
  doc.line(x1, y, x2, y);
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
