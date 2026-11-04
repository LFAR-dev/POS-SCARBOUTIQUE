"use client";

import { useState } from "react";
import { RefreshCw, Copy, Check } from "lucide-react";

const LOWER = "abcdefghijkmnpqrstuvwxyz";
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const NUMBERS = "23456789";
const SYMBOLS = "!@#$%&*?";

export function generateStrongPassword(length = 16): string {
  const all = LOWER + UPPER + NUMBERS + SYMBOLS;
  const required = [
    LOWER[Math.floor(Math.random() * LOWER.length)],
    UPPER[Math.floor(Math.random() * UPPER.length)],
    NUMBERS[Math.floor(Math.random() * NUMBERS.length)],
    SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
  ];
  const rest = Array.from({ length: length - 4 }, () =>
    all.charAt(Math.floor(Math.random() * all.length))
  );
  const combined = [...required, ...rest];
  for (let i = combined.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [combined[i], combined[j]] = [combined[j], combined[i]];
  }
  return combined.join("");
}

type Props = {
  onGenerate: (password: string) => void;
};

export function PasswordGenerator({ onGenerate }: Props) {
  const [copied, setCopied] = useState(false);

  function handleGenerate() {
    const password = generateStrongPassword(16);
    onGenerate(password);
    setCopied(false);
  }

  async function handleCopy() {
    const password = generateStrongPassword(16);
    onGenerate(password);
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard no disponible
    }
  }

  return (
    <div className="flex items-center gap-2 mt-2">
      <button
        type="button"
        onClick={handleGenerate}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B69A67] hover:text-[#A88A5A] transition-colors"
      >
        <RefreshCw className="w-3 h-3" />
        Generar segura
      </button>
      <span className="text-[#C8BCAF]">·</span>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B69A67] hover:text-[#A88A5A] transition-colors"
      >
        {copied ? (
          <>
            <Check className="w-3 h-3" />
            Copiada
          </>
        ) : (
          <>
            <Copy className="w-3 h-3" />
            Generar y copiar
          </>
        )}
      </button>
    </div>
  );
}
