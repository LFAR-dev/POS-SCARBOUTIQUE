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
    fontScale?: number;
    imageScale?: number;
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

const PAGE_WIDTH = 58;
const MARGIN = 4;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const CENTER = PAGE_WIDTH / 2;

const ACCENT: [number, number, number] = [182, 154, 103];
const DARK: [number, number, number] = [41, 39, 37];
const MUTED: [number, number, number] = [130, 120, 110];

export async function generateTicketPDF(data: TicketData): Promise<jsPDF> {
  // Primera pasada: crear documento largo para medir
  const doc = new jsPDF({
    unit: "mm",
    format: [PAGE_WIDTH, 400],
    compress: true,
  });

  let y = MARGIN + 2;

  // LOGO
  if (data.business.showLogo && data.business.logoUrl) {
    try {
      const img = await loadImage(data.business.logoUrl);
      const logoSize = 14;
      doc.addImage(
        img,
        "PNG",
        (PAGE_WIDTH - logoSize) / 2,
        y,
        logoSize,
        logoSize
      );
      y += logoSize + 2.5;
    } catch {}
  }

  // NOMBRE
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...DARK);
  const nameLines = doc.splitTextToSize(
    data.business.name.toUpperCase(),
    CONTENT_WIDTH
  );
  doc.text(nameLines, CENTER, y, { align: "center" });
  y += nameLines.length * 4 + 0.5;

  // TAGLINE
  if (data.business.tagline) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.setTextColor(...ACCENT);
    doc.text(data.business.tagline.toUpperCase(), CENTER, y, {
      align: "center",
      charSpace: 0.8,
    });
    y += 3.5;
  }

  // DATOS DEL NEGOCIO
  doc.setFontSize(5.5);
  doc.setTextColor(...MUTED);
  doc.setFont("helvetica", "normal");

  if (data.business.address) {
    const lines = doc.splitTextToSize(data.business.address, CONTENT_WIDTH);
    doc.text(lines, CENTER, y, { align: "center" });
    y += lines.length * 2.6 + 0.3;
  }
  if (data.business.phone) {
    doc.text(`Tel: ${data.business.phone}`, CENTER, y, { align: "center" });
    y += 2.6;
  }
  if (data.business.whatsapp) {
    doc.text(`WhatsApp: ${data.business.whatsapp}`, CENTER, y, {
      align: "center",
    });
    y += 2.6;
  }
  if (data.business.instagram) {
    doc.text(data.business.instagram, CENTER, y, { align: "center" });
    y += 2.6;
  }
  if (data.business.rfc) {
    doc.text(`RFC: ${data.business.rfc}`, CENTER, y, { align: "center" });
    y += 2.6;
  }

  y += 1.5;
  dashed(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 3.5;

  // INFO DE VENTA
  doc.setFontSize(6);
  doc.setTextColor(...DARK);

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
  const atendLines = doc.splitTextToSize(
    data.sale.userName,
    CONTENT_WIDTH / 2
  );
  doc.text(atendLines, PAGE_WIDTH - MARGIN, y, { align: "right" });
  y += Math.max(3, atendLines.length * 3);

  dashed(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 3;

  // HEADER ITEMS
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.5);
  doc.setTextColor(...MUTED);
  doc.text("CANT", MARGIN, y);
  doc.text("DESCRIPCIÓN", MARGIN + 7, y);
  doc.text("IMPORTE", PAGE_WIDTH - MARGIN, y, { align: "right" });
  y += 2.5;
  dashed(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 2.5;

  // ITEMS
  doc.setTextColor(...DARK);

  data.sale.items.forEach((item) => {
    doc.setFontSize(6);
    doc.setFont("helvetica", "bold");
    doc.text(String(item.qty), MARGIN, y);
    doc.setFont("helvetica", "normal");
    const descLines = doc.splitTextToSize(item.name, CONTENT_WIDTH - 20);
    doc.text(descLines, MARGIN + 7, y);
    doc.text(item.lineTotal.toFixed(2), PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    y += descLines.length * 2.8;

    if (item.variant) {
      doc.setFontSize(5);
      doc.setTextColor(...MUTED);
      doc.text(item.variant, MARGIN + 7, y);
      y += 2.4;
    }

    doc.setFontSize(5);
    doc.setTextColor(...MUTED);
    doc.text(
      `${item.sku} · $${item.unitPrice.toFixed(2)} c/u`,
      MARGIN + 7,
      y
    );
    y += 3.2;
    doc.setTextColor(...DARK);
  });

  y += 0.5;
  dashed(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 3;

  // TOTALES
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
    doc.setTextColor(...DARK);
    y += 3;
  }

  if (data.business.ivaEnabled) {
    const iva =
      data.sale.total - data.sale.total / (1 + data.business.ivaRate / 100);
    doc.setFontSize(5.5);
    doc.setTextColor(...MUTED);
    doc.text(`IVA incluido (${data.business.ivaRate}%)`, MARGIN, y);
    doc.text(`$${iva.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, { align: "right" });
    y += 2.8;
    doc.setTextColor(...DARK);
  }

  y += 1;
  solid(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 4;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("TOTAL", MARGIN, y);
  doc.text(`$${data.sale.total.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
    align: "right",
  });
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6);

  // MÉTODO DE PAGO
  data.sale.payments.forEach((p) => {
    doc.text(METHOD_LABEL[p.method] ?? p.method, MARGIN, y);
    doc.text(`$${p.amount.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    y += 3;
  });

  // EFECTIVO RECIBIDO Y CAMBIO
  if (data.sale.cashReceived > 0) {
    doc.text("Recibido", MARGIN, y);
    doc.text(`$${data.sale.cashReceived.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    y += 3;

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...ACCENT);
    doc.setFontSize(7);
    doc.text("Cambio", MARGIN, y);
    doc.text(`$${data.sale.change.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    doc.setTextColor(...DARK);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6);
    y += 3.5;
  }

  dashed(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 4;

  // POLÍTICAS
  if (data.business.policies) {
    doc.setFontSize(5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...DARK);
    doc.text("POLÍTICAS DE CAMBIO", CENTER, y, {
      align: "center",
      charSpace: 0.3,
    });
    y += 2.8;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    const policyLines = doc.splitTextToSize(
      data.business.policies,
      CONTENT_WIDTH
    );
    doc.text(policyLines, CENTER, y, { align: "center" });
    y += policyLines.length * 2.3 + 2;
  }

  // FOOTER
  if (data.business.footer) {
    doc.setFontSize(6);
    doc.setFont("helvetica", "bolditalic");
    doc.setTextColor(...ACCENT);
    const footerLines = doc.splitTextToSize(
      data.business.footer,
      CONTENT_WIDTH
    );
    doc.text(footerLines, CENTER, y, { align: "center" });
    y += footerLines.length * 3;
  }

  y += MARGIN;

  // Ajustar alto exacto del PDF al contenido
  (doc as any).internal.pageSize.height = y;
  (doc as any).internal.pages[0][3] = y;

  return doc;
}

function dashed(doc: jsPDF, x1: number, y: number, x2: number) {
  doc.setDrawColor(220, 210, 200);
  doc.setLineWidth(0.1);
  let currentX = x1;
  while (currentX < x2) {
    doc.line(currentX, y, Math.min(currentX + 0.8, x2), y);
    currentX += 1.6;
  }
}

function solid(doc: jsPDF, x1: number, y: number, x2: number) {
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
