import QRCode from "qrcode";

type LabelData = {
  qrContent: string;
  productName: string;
  size?: string | null;
  color?: string | null;
  price?: number;
  sku?: string;
  includeDetails: boolean;
};

/**
 * Genera una imagen PNG (dataURL) con el QR y opcionalmente los detalles
 * Formato: 400x400 px (cuadrado, listo para imprimir como etiqueta 50x50mm)
 */
export async function generateQRLabel(data: LabelData): Promise<string> {
  const size = 400;
  const padding = 20;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  // Fondo blanco
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, size, size);

  if (!data.includeDetails) {
    // Solo QR, grande y centrado
    const qrDataUrl = await QRCode.toDataURL(data.qrContent, {
      width: size - padding * 2,
      margin: 1,
      color: { dark: "#292725", light: "#FFFFFF" },
    });
    const img = await loadImage(qrDataUrl);
    ctx.drawImage(img, padding, padding, size - padding * 2, size - padding * 2);
    return canvas.toDataURL("image/png");
  }

  // Con detalles: QR arriba, texto debajo
  const qrSize = 240;
  const qrX = (size - qrSize) / 2;
  const qrY = padding;

  const qrDataUrl = await QRCode.toDataURL(data.qrContent, {
    width: qrSize,
    margin: 1,
    color: { dark: "#292725", light: "#FFFFFF" },
  });
  const qrImg = await loadImage(qrDataUrl);
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Texto debajo
  const textY = qrY + qrSize + 12;

  // Nombre (truncado si es muy largo)
  ctx.fillStyle = "#292725";
  ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, Arial, sans-serif";
  ctx.textAlign = "center";
  const name =
    data.productName.length > 28
      ? data.productName.slice(0, 27) + "…"
      : data.productName;
  ctx.fillText(name, size / 2, textY);

  // Talla / color
  const variant = [data.size, data.color].filter(Boolean).join(" / ");
  if (variant) {
    ctx.fillStyle = "#82786E";
    ctx.font = "11px -apple-system, BlinkMacSystemFont, Arial, sans-serif";
    ctx.fillText(variant, size / 2, textY + 18);
  }

  // Precio
  if (data.price !== undefined) {
    ctx.fillStyle = "#B69A67";
    ctx.font = "bold 18px -apple-system, BlinkMacSystemFont, Arial, sans-serif";
    ctx.fillText(`$${data.price.toFixed(2)}`, size / 2, textY + 42);
  }

  // SKU
  if (data.sku) {
    ctx.fillStyle = "#C8BCAF";
    ctx.font = "8px -apple-system, BlinkMacSystemFont, monospace";
    ctx.fillText(data.sku, size / 2, size - 10);
  }

  return canvas.toDataURL("image/png");
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/**
 * Descarga la imagen con un nombre descriptivo
 */
export function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Genera un nombre de archivo limpio y descriptivo
 */
export function buildQRFilename(
  productName: string,
  size: string | null,
  color: string | null,
  sku: string,
  includeDetails: boolean
): string {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  const parts = [clean(productName)];
  if (size) parts.push(clean(size));
  if (color) parts.push(clean(color));
  parts.push(clean(sku));
  if (includeDetails) parts.push("con-detalles");

  return `QR-${parts.join("-")}.png`;
}
