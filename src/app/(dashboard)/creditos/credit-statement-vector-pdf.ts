"use client";

import type { CreditStatementData } from "./credit-statement-types";

/**
 * PDF verdadero: tipografía, bordes y tablas son vectores; nunca se convierte
 * un screenshot/PNG a PDF. Únicamente el logotipo es un recurso raster.
 * Soporta iPhone (Safari), Mac y navegadores de escritorio sin depender del canvas.
 */

const MONEY = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = 42;
const RIGHT = PAGE.width - MARGIN;
const BODY_BOTTOM = 763;
const GOLD: [number, number, number] = [163, 131, 83];
const GOLD_LIGHT: [number, number, number] = [244, 239, 231];
const BLACK: [number, number, number] = [41, 39, 37];
const MUTED: [number, number, number] = [106, 96, 87];
const BORDER: [number, number, number] = [225, 217, 205];

function clean(value: unknown): string {
  return String(value ?? "")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2022]/g, "-")
    .replace(/[^\u000a\u0020-\u007e\u00a0-\u00ff]/g, " ")
    .trim();
}
function money(value: number) { return MONEY.format(Number(value) || 0); }
function date(value: string) {
  const parsed = value.length === 10 ? value + "T12:00:00Z" : value;
  return new Date(parsed).toLocaleDateString("es-MX", {
    timeZone: "America/Mexico_City", day: "2-digit", month: "short", year: "numeric",
  });
}
function dateTime(value: string) {
  return new Date(value).toLocaleString("es-MX", {
    timeZone: "America/Mexico_City", day: "2-digit", month: "short",
    year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true,
  });
}

async function logoAsJpeg(url: string) {
  // El JPEG del negocio se inserta a su resolución original/cercana;
  // si falla CORS no debe fallar el documento completo.
  return new Promise<{ data: string; ratio: number } | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    let resolved = false;
    const timer = window.setTimeout(() => finish(null), 9000);
    function finish(value: { data: string; ratio: number } | null) {
      if (resolved) return;
      resolved = true;
      window.clearTimeout(timer);
      resolve(value);
    }
    img.onload = () => {
      try {
        if (!img.naturalWidth || !img.naturalHeight) return finish(null);
        const canvas = document.createElement("canvas");
        const ratio = img.naturalWidth / img.naturalHeight;
        const width = Math.min(img.naturalWidth, 1200);
        const height = Math.max(1, Math.round(width / ratio));
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return finish(null);
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        finish({ data: canvas.toDataURL("image/jpeg", 0.96), ratio });
        canvas.width = 0;
        canvas.height = 0;
      } catch { finish(null); }
    };
    img.onerror = () => finish(null);
    img.src = url;
  });
}

export async function createVectorCreditPdf(data: CreditStatementData): Promise<{
  blob: Blob; hasLogo: boolean; pages: number;
}> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "portrait", unit: "pt", format: "a4",
    compress: true, putOnlyUsedFonts: true,
  });
  doc.setProperties({
    title: "Estado de cuenta de crédito - Scarlett Boutique",
    subject: "Productos, pagos y saldo",
    author: clean(data.settings.business_name),
    creator: "POS Scarlett Boutique",
  });

  const logo = data.settings.ticket_show_logo && data.settings.logo_url
    ? await logoAsJpeg(data.settings.logo_url) : null;

  let y = 0;
  function text(txt: unknown, x: number, baseline: number, size = 10,
    weight: "normal" | "bold" = "normal", color: number[] = BLACK,
    align: "left" | "right" | "center" = "left") {
    doc.setFont("helvetica", weight);
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(clean(txt), x, baseline, { align });
  }
  function rule(at: number, from = MARGIN, to = RIGHT) {
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.65);
    doc.line(from, at, to, at);
  }
  function pageHeader(first = false) {
    doc.setFillColor(...GOLD);
    doc.rect(0, 0, PAGE.width, 7, "F");
    if (first) {
      if (logo) {
        try {
          const maxW = 92, maxH = 73;
          let w = maxW, h = maxW / logo.ratio;
          if (h > maxH) { h = maxH; w = h * logo.ratio; }
          doc.addImage(logo.data, "JPEG", RIGHT - w, 23, w, h, undefined, "FAST");
        } catch { /* El texto del negocio sigue siendo el encabezado. */ }
      }
      text(data.settings.business_name, MARGIN, 47, 18, "bold");
      if (data.settings.tagline) text(data.settings.tagline, MARGIN, 66, 9, "normal", MUTED);
      text("ESTADO DE CUENTA DE CRÉDITO", MARGIN, 111, 15, "bold", GOLD);
      text(data.scope === "paid" ? "CUENTA LIQUIDADA" : "CUENTA ACTIVA",
        MARGIN, 130, 9, "bold", MUTED);
      text("Emisión: " + dateTime(data.issued_at), RIGHT, 130, 9, "normal", MUTED, "right");
      rule(143);
      y = 165;
    } else {
      text(data.settings.business_name, MARGIN, 46, 13, "bold");
      text("ESTADO DE CUENTA - CONTINUACIÓN", RIGHT, 46, 9, "bold", GOLD, "right");
      rule(57);
      text("Clienta: " + data.customer.full_name, MARGIN, 77, 10, "normal", MUTED);
      y = 100;
    }
  }
  function newPage() {
    doc.addPage();
    pageHeader(false);
  }
  function ensure(height: number) {
    if (y + height > BODY_BOTTOM) newPage();
  }
  function heading(title: string) {
    ensure(45);
    y += 8;
    text(title.toUpperCase(), MARGIN, y + 11, 11, "bold", GOLD);
    y += 22;
    rule(y);
    y += 12;
  }
  function lines(value: unknown, maxWidth: number, size = 10) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    return doc.splitTextToSize(clean(value), maxWidth) as string[];
  }
  function amountLine(label: string, amount: number, bold = false) {
    ensure(25);
    text(label, MARGIN + 10, y + 12, 10.5, bold ? "bold" : "normal", bold ? BLACK : MUTED);
    text(money(amount), RIGHT - 10, y + 12, 11, bold ? "bold" : "normal", BLACK, "right");
    y += 24;
  }

  pageHeader(true);
  doc.setFillColor(249, 247, 243);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(MARGIN, y - 5, RIGHT - MARGIN, 90, 7, 7, "FD");
  text("CLIENTA", MARGIN + 14, y + 11, 8.5, "bold", GOLD);
  const clientName = lines(data.customer.full_name, 370, 13).slice(0, 2);
  for (let i = 0; i < clientName.length; i++) {
    text(clientName[i], MARGIN + 14, y + 30 + i * 15, 13, "bold");
  }
  if (data.customer.phone) {
    text("Tel. " + data.customer.phone, MARGIN + 14, y + 62, 9, "normal", MUTED);
  }
  text("Inicio: " + date(data.opened_at), RIGHT - 15, y + 15, 9, "normal", MUTED, "right");
  if (data.due_date) text("Vence: " + date(data.due_date), RIGHT - 15, y + 30, 9, "normal", MUTED, "right");
  y += 101;

  // Resumen primero: una clienta ve inmediatamente cuánto debe.
  const columns = [
    { label: "TOTAL DE PRODUCTOS", value: data.total },
    { label: "TOTAL ABONADO", value: data.paid },
    { label: "SALDO PENDIENTE", value: data.balance },
  ];
  const gap = 10, cardWidth = (RIGHT - MARGIN - gap * 2) / 3;
  for (let i = 0; i < columns.length; i++) {
    const x = MARGIN + i * (cardWidth + gap);
    doc.setFillColor(...(i === 2 ? GOLD_LIGHT : [250, 248, 245] as [number,number,number]));
    doc.setDrawColor(...BORDER);
    doc.roundedRect(x, y, cardWidth, 67, 5, 5, "FD");
    text(columns[i].label, x + 10, y + 21, 7.5, "bold", MUTED);
    text(money(columns[i].value), x + 10, y + 46, 14, "bold", i === 2 ? GOLD : BLACK);
  }
  y += 78;
  const folioLines = lines("Folio" + (data.folios.length === 1 ? "" : "s") + ": " + data.folios.join(" / "), RIGHT - MARGIN, 9);
  for (const part of folioLines) {
    ensure(14);
    text(part, MARGIN, y + 9, 9, "normal", MUTED);
    y += 14;
  }

  heading("Detalle de productos");
  text("FECHA", MARGIN + 2, y + 1, 8, "bold", MUTED);
  text("PRODUCTO", MARGIN + 82, y + 1, 8, "bold", MUTED);
  text("CANT.", 402, y + 1, 8, "bold", MUTED, "right");
  text("IMPORTE", RIGHT - 5, y + 1, 8, "bold", MUTED, "right");
  y += 17;
  rule(y - 7);
  for (const item of data.items) {
    const name = lines(item.product_name, 230, 10.5);
    const variant = item.variant_description ? lines(item.variant_description, 230, 9) : [];
    const rowH = Math.max(45, name.length * 13 + variant.length * 11 + 19);
    ensure(rowH + 4);
    const yy = y;
    text(date(item.created_at), MARGIN + 2, yy + 13, 8.5, "normal", MUTED);
    for (let k = 0; k < name.length; k++) {
      text(name[k], MARGIN + 82, yy + 13 + k * 13, 10.5, k === 0 ? "bold" : "normal");
    }
    for (let k = 0; k < variant.length; k++) {
      text(variant[k], MARGIN + 82, yy + 15 + name.length * 13 + k * 11, 9, "normal", MUTED);
    }
    text(String(item.quantity), 402, yy + 13, 10, "normal", BLACK, "right");
    text(money(item.line_total), RIGHT - 5, yy + 13, 10, "bold", BLACK, "right");
    text(money(item.unit_price) + " c/u", RIGHT - 5, yy + 28, 8.5, "normal", MUTED, "right");
    y += rowH;
    rule(y);
    y += 6;
  }
  if (!data.items.length) {
    ensure(30);
    text("Sin productos registrados.", MARGIN, y + 12, 10, "normal", MUTED);
    y += 30;
  }

  heading("Desglose de la cuenta");
  amountLine("Subtotal", data.subtotal);
  if (data.discount > 0) amountLine("Descuento", -data.discount);
  amountLine("Total acumulado", data.total, true);
  amountLine("Anticipos iniciales", data.deposit);
  amountLine("Abonos posteriores", Math.max(0, data.paid - data.deposit));
  amountLine("Total pagado", data.paid, true);
  rule(y + 2); y += 10;
  amountLine("SALDO PENDIENTE", data.balance, true);

  heading("Historial de abonos");
  for (const payment of data.payments) {
    const details = lines(({
      cash: "Efectivo", card: "Tarjeta", transfer: "Transferencia", other: "Otro",
    } as Record<string,string>)[payment.method] || payment.method, 275, 9);
    const reference = payment.reference ? lines("Ref. " + payment.reference, 275, 9) : [];
    const h = Math.max(43, 23 + details.length * 11 + reference.length * 11);
    ensure(h);
    text(dateTime(payment.created_at), MARGIN + 3, y + 12, 9, "bold");
    for (let j = 0; j < details.length; j++) {
      text(details[j], MARGIN + 3, y + 27 + j * 11, 9, "normal", MUTED);
    }
    for (let j = 0; j < reference.length; j++) {
      text(reference[j], MARGIN + 3, y + 27 + details.length * 11 + j * 11, 9, "normal", MUTED);
    }
    text(money(payment.amount), RIGHT - 4, y + 13, 11, "bold", BLACK, "right");
    y += h;
    rule(y);
    y += 5;
  }
  if (!data.payments.length) {
    ensure(25);
    text("Sin abonos registrados.", MARGIN, y + 12, 10, "normal", MUTED);
    y += 25;
  }

  ensure(50);
  y += 18;
  text("Estado de cuenta informativo. Importes registrados al momento de emisión.",
    MARGIN, y, 9, "normal", MUTED);
  if (data.settings.whatsapp_phone) {
    text("WhatsApp de la boutique: " + data.settings.whatsapp_phone,
      MARGIN, y + 17, 9, "normal", MUTED);
  }

  const count = doc.getNumberOfPages();
  for (let page = 1; page <= count; page++) {
    doc.setPage(page);
    rule(791);
    text(clean(data.settings.business_name), MARGIN, 808, 8, "normal", MUTED);
    text("Página " + page + " de " + count, RIGHT, 808, 8, "normal", MUTED, "right");
  }
  return { blob: doc.output("blob"), pages: count, hasLogo: !!logo };
}
