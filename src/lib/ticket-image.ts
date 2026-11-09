import type { TicketData } from "./ticket-pdf";

const METHOD_LABEL: Record<string, string> = {
  cash: "Efectivo",
  card: "Tarjeta",
  transfer: "Transferencia",
  other: "Otro",
};

const SCALE_DEFAULT = 2;
const WIDTH_BASE = 480;

type Line =
  | {
      type: "text";
      text: string;
      size: number;
      weight: "normal" | "bold" | "italic";
      color: string;
      align: "left" | "center" | "right";
      value?: string;
    }
  | { type: "divider" }
  | { type: "spacer"; height: number }
  | { type: "logo" };

export async function generateTicketImage(data: TicketData): Promise<string> {
  const imageScale = data.business.imageScale ?? 1;
  const SCALE = SCALE_DEFAULT * imageScale;
  const WIDTH = WIDTH_BASE * SCALE;
  const PADDING = 24 * SCALE;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const lines: Line[] = [];

  const pushText = (
    text: string,
    size = 13,
    weight: "normal" | "bold" | "italic" = "normal",
    color = "#292725",
    align: "left" | "center" | "right" = "left",
    value?: string
  ) => {
    lines.push({
      type: "text",
      text,
      size: size * SCALE,
      weight,
      color,
      align,
      value,
    });
  };

  const pushDivider = () => lines.push({ type: "divider" });
  const pushSpacer = (h = 8) => lines.push({ type: "spacer", height: h * SCALE });

  let logoImg: HTMLImageElement | null = null;
  if (data.business.showLogo && data.business.logoUrl) {
    try {
      logoImg = await loadImage(data.business.logoUrl);
      lines.push({ type: "logo" });
    } catch {}
  }

  // ENCABEZADO
  pushText(data.business.name.toUpperCase(), 20, "bold", "#292725", "center");
  if (data.business.tagline) {
    pushText(
      data.business.tagline.toUpperCase(),
      10,
      "normal",
      "#B69A67",
      "center"
    );
  }
  pushSpacer(4);

  if (data.business.address) {
    wrap(data.business.address, 32).forEach((l) =>
      pushText(l, 11, "normal", "#82786E", "center")
    );
  }
  if (data.business.phone) {
    pushText(`Tel: ${data.business.phone}`, 11, "normal", "#82786E", "center");
  }
  if (data.business.whatsapp) {
    pushText(`WhatsApp: ${data.business.whatsapp}`, 11, "normal", "#82786E", "center");
  }
  if (data.business.instagram) {
    pushText(data.business.instagram, 11, "normal", "#82786E", "center");
  }
  if (data.business.rfc) {
    pushText(`RFC: ${data.business.rfc}`, 11, "normal", "#82786E", "center");
  }

  pushSpacer(8);
  pushDivider();

  // INFO
  pushText(`Folio: ${data.sale.folio}`, 12);
  pushText(`Fecha: ${data.sale.date}`, 12);
  pushText(`Atendió: ${data.sale.userName}`, 12);
  pushDivider();

  // HEADER ITEMS
  pushText("CANT    DESCRIPCIÓN", 10, "bold", "#82786E", "left", "IMPORTE");
  pushDivider();

  // ITEMS
  data.sale.items.forEach((item) => {
    const left = `${String(item.qty).padEnd(5)}${truncate(item.name, 30)}`;
    pushText(left, 13, "bold", "#292725", "left", item.lineTotal.toFixed(2));

    if (item.variant) {
      pushText(`        ${item.variant}`, 10, "normal", "#82786E");
    }
    pushText(
      `        ${item.sku} · $${item.unitPrice.toFixed(2)} c/u`,
      10,
      "normal",
      "#82786E"
    );
    pushSpacer(4);
  });

  pushDivider();

  // TOTALES
  pushText("Subtotal", 12, "normal", "#292725", "left", data.sale.subtotal.toFixed(2));

  if (data.sale.discount > 0) {
    pushText(
      "Descuento",
      12,
      "normal",
      "#C67B5C",
      "left",
      `-${data.sale.discount.toFixed(2)}`
    );
  }

  if (data.business.ivaEnabled) {
    const iva =
      data.sale.total - data.sale.total / (1 + data.business.ivaRate / 100);
    pushText(
      `IVA (${data.business.ivaRate}%)`,
      10,
      "normal",
      "#82786E",
      "left",
      iva.toFixed(2)
    );
  }

  pushSpacer(2);
  pushText("TOTAL", 18, "bold", "#292725", "left", data.sale.total.toFixed(2));
  pushSpacer(4);

  // PAGOS
  data.sale.payments.forEach((p) => {
    pushText(
      METHOD_LABEL[p.method] ?? p.method,
      12,
      "normal",
      "#292725",
      "left",
      p.amount.toFixed(2)
    );
  });

  if (data.sale.cashReceived > 0) {
    pushText(
      "Recibido",
      12,
      "normal",
      "#292725",
      "left",
      data.sale.cashReceived.toFixed(2)
    );
    pushText(
      "Cambio",
      15,
      "bold",
      "#B69A67",
      "left",
      data.sale.change.toFixed(2)
    );
  }

  pushSpacer(6);
  pushDivider();

  // POLÍTICAS
  if (data.business.policies) {
    pushText("POLÍTICAS DE CAMBIO", 10, "bold", "#292725", "center");
    wrap(data.business.policies, 50).forEach((l) =>
      pushText(l, 10, "normal", "#82786E", "center")
    );
    pushSpacer(4);
  }

  // FOOTER
  if (data.business.footer) {
    wrap(data.business.footer, 45).forEach((l) =>
      pushText(l, 12, "italic", "#B69A67", "center")
    );
  }

  pushSpacer(8);

  // MEDIR
  let totalHeight = PADDING * 2;
  lines.forEach((l) => {
    if (l.type === "text") totalHeight += l.size + 6 * SCALE;
    else if (l.type === "divider") totalHeight += 12 * SCALE;
    else if (l.type === "spacer") totalHeight += l.height;
    else if (l.type === "logo") totalHeight += 120 * SCALE + 12 * SCALE;
  });

  canvas.width = WIDTH;
  canvas.height = totalHeight;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, WIDTH, totalHeight);

  let y = PADDING;

  for (const line of lines) {
    if (line.type === "logo" && logoImg) {
      // Logo grande: 70% del ancho del ticket
      const maxW = WIDTH * 0.7;
      const maxH = 120 * SCALE;
      const ratio = Math.min(maxW / logoImg.width, maxH / logoImg.height);
      const w = logoImg.width * ratio;
      const h = logoImg.height * ratio;
      ctx.drawImage(logoImg, (WIDTH - w) / 2, y, w, h);
      y += h + 12 * SCALE;
    } else if (line.type === "divider") {
      ctx.strokeStyle = "#E8DFD3";
      ctx.setLineDash([4 * SCALE, 4 * SCALE]);
      ctx.lineWidth = SCALE;
      ctx.beginPath();
      ctx.moveTo(PADDING, y + 5 * SCALE);
      ctx.lineTo(WIDTH - PADDING, y + 5 * SCALE);
      ctx.stroke();
      ctx.setLineDash([]);
      y += 12 * SCALE;
    } else if (line.type === "spacer") {
      y += line.height;
    } else if (line.type === "text") {
      const weight =
        line.weight === "bold"
          ? "bold"
          : line.weight === "italic"
          ? "italic"
          : "normal";
      ctx.font = `${weight} ${line.size}px -apple-system, BlinkMacSystemFont, Arial, sans-serif`;
      ctx.fillStyle = line.color;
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

      ctx.fillText(line.text, x, y);

      if (line.value) {
        ctx.textAlign = "right";
        ctx.fillText(line.value, WIDTH - PADDING, y);
      }

      y += line.size + 6 * SCALE;
    }
  }

  return canvas.toDataURL("image/png");
}

function wrap(text: string, maxChars: number): string[] {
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
