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
    logoWidth?: number;
    logoHeight?: number;
    logoPosition?: "left" | "center" | "right";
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

const DARK: [number, number, number] = [41, 39, 37];
const MUTED: [number, number, number] = [130, 120, 110];
const ACCENT: [number, number, number] = [182, 154, 103];

export async function generateTicketPDF(data: TicketData): Promise<jsPDF> {
  const fontScale = data.business.fontScale ?? 1;

  // Crear documento con altura generosa (500mm) y recortar al final
  const doc = new jsPDF({
    unit: "mm",
    format: [PAGE_WIDTH, 500],
    compress: true,
  });

  let y = MARGIN + 2;

  // ===== LOGO =====
  let logoImg: HTMLImageElement | null = null;
  let logoW = 0;
  let logoH = 0;
  if (data.business.showLogo && data.business.logoUrl) {
    try {
      logoImg = await loadImageElement(data.business.logoUrl);
      const maxW = CONTENT_WIDTH * 0.7;
      const ratio = logoImg.naturalHeight / logoImg.naturalWidth;
      logoH = Math.min(maxW * ratio, 22);
      logoW = logoH / ratio;
    } catch {
      logoImg = null;
    }
  }

  if (logoImg) {
    const x = (PAGE_WIDTH - logoW) / 2;
    const canvas = document.createElement("canvas");
    canvas.width = logoImg.naturalWidth;
    canvas.height = logoImg.naturalHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(logoImg, 0, 0);
    const dataUrl = canvas.toDataURL("image/png");
    doc.addImage(dataUrl, "PNG", x, y, logoW, logoH);
    y += logoH + 3;
  }

  // ===== NOMBRE =====
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10 * fontScale);
  doc.setTextColor(DARK[0], DARK[1], DARK[2]);
  const nameLines = doc.splitTextToSize(
    data.business.name.toUpperCase(),
    CONTENT_WIDTH
  );
  doc.text(nameLines, CENTER, y, { align: "center" });
  y += nameLines.length * 4 * fontScale + 0.5;

  // ===== TAGLINE =====
  if (data.business.tagline) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5 * fontScale);
    doc.setTextColor(ACCENT[0], ACCENT[1], ACCENT[2]);
    doc.text(data.business.tagline.toUpperCase(), CENTER, y, {
      align: "center",
      charSpace: 0.8,
    });
    y += 3.5 * fontScale;
  }

  // ===== DATOS DEL NEGOCIO =====
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5 * fontScale);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);

  if (data.business.address) {
    const lines = doc.splitTextToSize(data.business.address, CONTENT_WIDTH);
    doc.text(lines, CENTER, y, { align: "center" });
    y += lines.length * 2.6 * fontScale + 0.3;
  }
  if (data.business.phone) {
    doc.text(`Tel: ${data.business.phone}`, CENTER, y, { align: "center" });
    y += 2.6 * fontScale;
  }
  if (data.business.whatsapp) {
    doc.text(`WhatsApp: ${data.business.whatsapp}`, CENTER, y, {
      align: "center",
    });
    y += 2.6 * fontScale;
  }
  if (data.business.instagram) {
    doc.text(data.business.instagram, CENTER, y, { align: "center" });
    y += 2.6 * fontScale;
  }
  if (data.business.rfc) {
    doc.text(`RFC: ${data.business.rfc}`, CENTER, y, { align: "center" });
    y += 2.6 * fontScale;
  }

  y += 1.5;
  dashed(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 3.5;

  // ===== INFO DE VENTA =====
  doc.setFontSize(6 * fontScale);
  doc.setTextColor(DARK[0], DARK[1], DARK[2]);

  doc.setFont("helvetica", "bold");
  doc.text("Folio:", MARGIN, y);
  doc.setFont("helvetica", "normal");
  doc.text(data.sale.folio, PAGE_WIDTH - MARGIN, y, { align: "right" });
  y += 3 * fontScale;

  doc.setFont("helvetica", "bold");
  doc.text("Fecha:", MARGIN, y);
  doc.setFont("helvetica", "normal");
  doc.text(data.sale.date, PAGE_WIDTH - MARGIN, y, { align: "right" });
  y += 3 * fontScale;

  doc.setFont("helvetica", "bold");
  doc.text("Atendió:", MARGIN, y);
  doc.setFont("helvetica", "normal");
  doc.text(data.sale.userName, PAGE_WIDTH - MARGIN, y, { align: "right" });
  y += 3.5 * fontScale;

  dashed(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 3;

  // ===== HEADER ITEMS =====
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.5 * fontScale);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text("CANT", MARGIN, y);
  doc.text("DESCRIPCIÓN", MARGIN + 7, y);
  doc.text("IMPORTE", PAGE_WIDTH - MARGIN, y, { align: "right" });
  y += 2.5 * fontScale;
  dashed(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 2.5;

  // ===== ITEMS =====
  doc.setTextColor(DARK[0], DARK[1], DARK[2]);
  data.sale.items.forEach((item) => {
    doc.setFontSize(6 * fontScale);
    doc.setFont("helvetica", "bold");
    doc.text(String(item.qty), MARGIN, y);
    doc.setFont("helvetica", "normal");
    const descLines = doc.splitTextToSize(item.name, CONTENT_WIDTH - 20);
    doc.text(descLines, MARGIN + 7, y);
    doc.text(item.lineTotal.toFixed(2), PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    y += descLines.length * 2.8 * fontScale;

    if (item.variant) {
      doc.setFontSize(5 * fontScale);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text(item.variant, MARGIN + 7, y);
      y += 2.4 * fontScale;
    }

    doc.setFontSize(5 * fontScale);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(
      `${item.sku} · $${item.unitPrice.toFixed(2)} c/u`,
      MARGIN + 7,
      y
    );
    y += 3.2 * fontScale;
    doc.setTextColor(DARK[0], DARK[1], DARK[2]);
  });

  y += 0.5;
  dashed(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 3;

  // ===== TOTALES =====
  doc.setFontSize(6.5 * fontScale);
  doc.text("Subtotal", MARGIN, y);
  doc.text(`$${data.sale.subtotal.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
    align: "right",
  });
  y += 3 * fontScale;

  if (data.sale.discount > 0) {
    doc.setTextColor(198, 123, 92);
    doc.text("Descuento", MARGIN, y);
    doc.text(`-$${data.sale.discount.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    doc.setTextColor(DARK[0], DARK[1], DARK[2]);
    y += 3 * fontScale;
  }

  if (data.business.ivaEnabled) {
    const iva =
      data.sale.total - data.sale.total / (1 + data.business.ivaRate / 100);
    doc.setFontSize(5.5 * fontScale);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(`IVA incluido (${data.business.ivaRate}%)`, MARGIN, y);
    doc.text(`$${iva.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, { align: "right" });
    y += 2.8 * fontScale;
    doc.setTextColor(DARK[0], DARK[1], DARK[2]);
  }

  y += 1;
  solid(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 4;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9 * fontScale);
  doc.text("TOTAL", MARGIN, y);
  doc.text(`$${data.sale.total.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
    align: "right",
  });
  y += 5 * fontScale;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6 * fontScale);

  // ===== PAGOS =====
  data.sale.payments.forEach((p) => {
    doc.text(METHOD_LABEL[p.method] ?? p.method, MARGIN, y);
    doc.text(`$${p.amount.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    y += 3 * fontScale;
  });

  if (data.sale.cashReceived > 0) {
    doc.text("Recibido", MARGIN, y);
    doc.text(`$${data.sale.cashReceived.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    y += 3 * fontScale;

    doc.setFont("helvetica", "bold");
    doc.setTextColor(ACCENT[0], ACCENT[1], ACCENT[2]);
    doc.setFontSize(7 * fontScale);
    doc.text("Cambio", MARGIN, y);
    doc.text(`$${data.sale.change.toFixed(2)}`, PAGE_WIDTH - MARGIN, y, {
      align: "right",
    });
    doc.setTextColor(DARK[0], DARK[1], DARK[2]);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6 * fontScale);
    y += 3.5 * fontScale;
  }

  dashed(doc, MARGIN, y, PAGE_WIDTH - MARGIN);
  y += 4;

  // ===== POLÍTICAS =====
  if (data.business.policies) {
    doc.setFontSize(5 * fontScale);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(DARK[0], DARK[1], DARK[2]);
    doc.text("POLÍTICAS DE CAMBIO", CENTER, y, {
      align: "center",
      charSpace: 0.3,
    });
    y += 2.8 * fontScale;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    const policyLines = doc.splitTextToSize(
      data.business.policies,
      CONTENT_WIDTH
    );
    doc.text(policyLines, CENTER, y, { align: "center" });
    y += policyLines.length * 2.3 * fontScale + 2;
  }

  // ===== FOOTER =====
  if (data.business.footer) {
    doc.setFontSize(6 * fontScale);
    doc.setFont("helvetica", "bolditalic");
    doc.setTextColor(ACCENT[0], ACCENT[1], ACCENT[2]);
    const footerLines = doc.splitTextToSize(
      data.business.footer,
      CONTENT_WIDTH
    );
    doc.text(footerLines, CENTER, y, { align: "center" });
    y += footerLines.length * 3 * fontScale;
  }

  // ===== RECORTAR AL ALTO REAL =====
  const finalHeight = Math.max(y + MARGIN, 60);
  (doc as any).internal.pageSize.height = finalHeight;
  if ((doc as any).internal.pages && (doc as any).internal.pages[0]) {
    (doc as any).internal.pages[0][3] = finalHeight;
  }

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

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}
