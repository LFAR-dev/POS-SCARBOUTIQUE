export function generateSKU(name: string, size?: string | null, color?: string | null): string {
  const base = name
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4)
    .padEnd(4, "X");

  const s = (size ?? "U").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 2).padEnd(2, "X");
  const c = (color ?? "U").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 2).padEnd(2, "X");

  const random = Math.random().toString(36).slice(2, 6).toUpperCase();

  return `${base}-${s}${c}-${random}`;
}

export function generateQRCode(variantId: string): string {
  return `SB:VAR:${variantId}`;
}
