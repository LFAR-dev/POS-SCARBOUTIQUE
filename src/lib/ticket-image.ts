import QRCode from "qrcode";
import type { TicketData } from "./ticket-pdf";

const METHOD_LABEL: Record<string, string> = {
  cash: "Efectivo",
  card: "Tarjeta",
  transfer: "Transferencia",
  other: "Otro",
};

// Tamaño pensado para compartir por WhatsApp con legibilidad perfecta
const WIDTH = 480;
const PADDING = 24;

export async function generateTicketImage(data: TicketData): Promise<string> {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  // Calcular alto dinámico según contenido
  const lines: Array<{
    type: "text" | "divider" | "logo" | "spacer" | "qr";
    text?: string;
    size?: number;
    weight?: "normal" | "bold" | "italic";
    color?: string;
    align?: "left" | "center" | "right";
    value?: string;
    height?: number;
  }> = [];

  const pushText = (
    text: string,
    size = 14,
    weight: "normal" | "bold" | "italic" = "normal",
    color = "#292725",
    align: "left" | "center" | "right" = "left"
  ) => {
    lines.push({ type: "text", text, size, weight, color, align });
  };

  const pushDivider = () => lines.push({ type: "divider" });
  const pushSpacer = (height = 8) => lines.push({ type: "spacer", height });

  // ===== LOGO =====
  let logoImg: HTMLImageElement | null = null;
  if (data.business.showLogo && data.business.logoUrl) {
    try {
      logoImg = await loadImage(data.business.logoUrl);
      lines.push({ type: "logo" });
    } catch {}
  }

  // ===== ENCABEZADO =====
  pushText(data.business.name.toUpperCase(), 20, "bold", "#292725", "center");
  if (data.business.tagline) {
    pushText(
      data.business.tagline.toUpperCase(),
      11,
      "normal",
      "#B69A67",
      "center"
    );
  }
  pushSpacer(4);

  // ===== DATOS DEL NEGOCIO =====
  if (data.business.address) {
    wrapText(data.business.address, 30).forEach((line) =>
      pushText(line, 11, "normal", "#82786E", "center")
    );
  }
  if (data.business.phone) pushText(`Tel: ${data.business.phone}`, 11, "normal", "#82786E", "center");
  if (data.business.whatsapp) pushText(`WhatsApp: ${data.business.whatsapp}`, 11, "normal", "#82786E", "center");
  if (data.business.instagram) pushText(data.business.instagram, 11, "normal", "#82786E", "center");
  if (data.business.rfc) pushText(`RFC: ${data.business.rfc}`, 11, "normal", "#82786E", "center");

  pushSpacer(8);
  pushDivider();

  // ===== INFO VENTA =====
  pushText(`Folio: ${data.sale.folio}`, 12);
  pushText(`Fecha: ${data.sale.date}`, 12);
  pushText(`Atendió: ${data.sale.userName}`, 12);
  pushDivider();

  // ===== HEADER ITEMS =====
  pushText("CANT   DESCRIPCIÓN                                  IMPORTE", 11, "bold", "#82786E");
  pushDivider();

  // ===== ITEMS =====
  data.sale.items.forEach((item) => {
    pushText(
      `${String(item.qty).padEnd(6)}${truncate(item.name, 34)}`,
      13,
      "normal"
    );
    // Alinear el importe a la derecha del mismo renglón
    lines[lines.length - 1].value = item.lineTotal.toFixed(2);

    if (item.variant) {
      pushText(`      ${item.variant}`, 10, "normal", "#82786E");
    }
    pushText(`      ${item.sku} · $${item.unitPrice.toFixed(2)} c/u`, 10, "normal", "#82786E");
    pushSpacer(4);
  });

  pushDivider();

  // ===== TOTALES =====
  pushText("Subtotal", 12, "normal");
  lines[lines.length - 1].value = data.sale.subtotal.toFixed(2);

  if (data.sale.discount > 0) {
    pushText("Descuento", 12, "normal", "#C67B5C");
    lines[lines.length - 1].value = `-${data.sale.discount.toFixed(2)}`;
  }

  if (data.business.ivaEnabled) {
    const ivaAmount =
      data.sale.total - data.sale.total / (1 + data.business.ivaRate / 100);
    pushText(`IVA incluido (${data.business.ivaRate}%)`, 10, "normal", "#82786E");
    lines[lines.length - 1].value = ivaAmount.toFixed(2);
  }

  pushSpacer(2);
  pushText("TOTAL", 18, "bold", "#292725");
  lines[lines.length - 1].value = data.sale.total.toFixed(2);

  pushSpacer(4);

  // ===== PAGOS =====
  data.sale.payments.forEach((p) => {
    pushText(METHOD_LABEL[p.method] ?? p.method, 12, "normal");
    lines[lines.length - 1].value = p.amount.toFixed(2);
  });

  if (data.sale.cashReceived > 0) {
    pushText("Recibido", 12, "normal");
    lines[lines.length - 1].value = data.sale.cashReceived.toFixed(2);

    pushText("Cambio", 14, "bold", "#B69A67");
    lines[lines.length - 1].value = data.sale.change.toFixed(2);
  }

  pushSpacer(6);
  pushDivider();

  // ===== POLÍTICAS =====
  if (data.business.policies) {
    pushText("POLÍTICAS DE CAMBIO", 11, "bold", "#292725", "center");
    wrapText(data.business.policies, 50).forEach((line) =>
      pushText(line, 10, "normal", "#82786E", "center")
    );
    pushSpacer(4);
  }

  // ===== FOOTER =====
  if (data.business.footer) {
    wrapText(data.business.footer, 45).forEach((line) =>
      pushText(line, 12, "italic", "#B69A67", "center")
    );
  }

  pushSpacer(8);

  // ===== CALCULAR ALTO TOTAL =====
  let totalHeight = PADDING * 2;
  lines.forEach((line) => {
    if (line.type === "text") totalHeight += (line.size ?? 12) + 6;
    else if (line.type === "divider") totalHeight += 12;
    else if (line.type === "spacer") totalHeight += line.height ?? 8;
    else if (line.type === "logo") totalHeight += 80 + 12;
  });

  canvas.width = WIDTH;
  canvas.height = totalHeight;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, WIDTH, totalHeight);

  // ===== DIBUJAR =====
  let y = PADDING;

  for (const line of lines) {
    if (line.type === "logo" && logoImg) {
      const maxW = 80;
      const maxH = 80;
      const ratio = Math.min(maxW / logoImg.width, maxH / logoImg.height);
      const w = logoImg.width * ratio;
      const h = logoImg.height * ratio;
      ctx.drawImage(logoImg, (WIDTH - w) / 2, y, w, h);
      y += h + 12;
    } else if (line.type === "divider") {
      ctx.strokeStyle = "#E8DFD3";
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PADDING, y + 5);
      ctx.lineTo(WIDTH - PADDING, y + 5);
      ctx.stroke();
      ctx.setLineDash([]);
      y += 12;
    } else if (line.type === "spacer") {
      y += line.height ?? 8;
    } else if (line.type === "text") {
      const size = line.size ?? 12;
      const weight = line.weight ?? "normal";
      const style =
        weight === "bold" ? "bold" : weight === "italic" ? "italic" : "normal";
      ctx.font = `${style} ${size}px -apple-system, BlinkMacSystemFont, Arial, sans-serif`;
      ctx.fillStyle = line.color ?? "#292725";
      ctx.textBaseline = "top";

      let x = PADDING;
      if (line.align === "center") {
        ctx.textAlign = "center";
        x = WIDTH / 2;
      } else if (line.align === "right") {
        ctx.textAlign = "right";
        x = WIDTH - PADDING;
      } else {
        ctx.textAlign = "left";
      }

      ctx.fillText(line.text ?? "", x, y);

      // Valor a la derecha (para precios)
      if (line.value) {
        ctx.textAlign = "right";
        ctx.fillText(line.value, WIDTH - PADDING, y);
      }

      y += size + 6;
    }
  }

  return canvas.toDataURL("image/png");
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length > maxChars) {
      if (current) lines.push(current.trim());
      current = w;
    } else {
      current = (current + " " + w).trim();
    }
  }
  if (current) lines.push(current);
  return lines;
}

function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max - 1) + "…" : text.padEnd(max, " ");
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}
