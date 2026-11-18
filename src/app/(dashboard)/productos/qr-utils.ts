// ─── Generación de QR y SKU ───────────────────────────────────

// Alfabeto sin caracteres ambiguos (sin O/0, I/1, L) para dictado/escaneo manual
const SKU_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const SKU_LENGTH = 5;

/**
 * Genera un SKU único de EXACTAMENTE 5 caracteres alfanuméricos en mayúsculas.
 * Ej: "K7M2P", "A9B4C"
 *
 * Usa crypto si está disponible; fallback a Math.random.
 */
export function generateSKU(
  _productName?: string,
  _size?: string | null,
  _color?: string | null
): string {
  let sku = "";
  const cryptoObj = typeof crypto !== "undefined" ? crypto : undefined;

  if (cryptoObj && cryptoObj.getRandomValues) {
    const bytes = new Uint8Array(SKU_LENGTH);
    cryptoObj.getRandomValues(bytes);
    for (let i = 0; i < SKU_LENGTH; i++) {
      sku += SKU_ALPHABET[bytes[i] % SKU_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < SKU_LENGTH; i++) {
      sku += SKU_ALPHABET[Math.floor(Math.random() * SKU_ALPHABET.length)];
    }
  }
  return sku;
}

/**
 * Genera un SKU único verificando contra la BD.
 * Recibe una función `checkExists` que devuelve true si el SKU ya existe.
 * Reintenta hasta `maxAttempts` veces.
 */
export async function generateUniqueSKU(
  checkExists: (sku: string) => Promise<boolean>,
  maxAttempts = 12
): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const candidate = generateSKU();
    if (!(await checkExists(candidate))) return candidate;
  }
  throw new Error("No se pudo generar un SKU único. Intenta de nuevo.");
}

/**
 * Genera el string de QR a partir del ID de variante.
 * Formato: "SB:VAR:<uuid>"
 */
export function generateQRCode(variantId: string): string {
  return `SB:VAR:${variantId}`;
}
