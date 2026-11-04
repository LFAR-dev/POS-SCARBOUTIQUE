"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlus, X, Loader2, Trash2 } from "lucide-react";
import { uploadLogo, removeLogo } from "./logo-actions";

type Props = {
  logoUrl: string | null;
  onChange: (url: string | null) => void;
};

export function LogoUploader({ logoUrl, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function handleFile(file: File) {
    setError(null);
    if (file.size > 2 * 1024 * 1024) {
      setError("La imagen excede 2MB");
      return;
    }
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    const result = await uploadLogo(formData);
    setUploading(false);
    if (result.error) setError(result.error);
    else if (result.url) onChange(result.url);
  }

  function handleRemove() {
    if (!confirm("¿Eliminar el logo actual?")) return;
    startTransition(async () => {
      const result = await removeLogo();
      if (!result.error) onChange(null);
    });
  }

  return (
    <div>
      <label className="block text-xs font-medium text-[#82786E] mb-2 uppercase tracking-wider">
        Logo del negocio
      </label>

      <div className="flex items-center gap-3">
        {logoUrl ? (
          <div className="relative w-24 h-24 rounded-lg border border-[#E8DFD3] bg-white overflow-hidden flex items-center justify-center p-2 group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl}
              alt="Logo"
              className="max-w-full max-h-full object-contain"
            />
            <button
              type="button"
              onClick={handleRemove}
              className="absolute inset-0 bg-[#292725]/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
              aria-label="Eliminar logo"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="w-24 h-24 rounded-lg border-2 border-dashed border-[#C8BCAF] hover:border-[#B69A67] bg-[#F8F6F2] hover:bg-[#F0EBE3] flex flex-col items-center justify-center gap-1 transition-colors disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="w-5 h-5 text-[#B69A67] animate-spin" />
            ) : (
              <>
                <ImagePlus className="w-5 h-5 text-[#82786E]" />
                <span className="text-[10px] text-[#82786E] uppercase tracking-wider">
                  Subir
                </span>
              </>
            )}
          </button>
        )}

        <div className="flex-1 text-xs text-[#82786E]">
          <p className="font-medium text-[#292725]">JPG, PNG, WEBP o SVG</p>
          <p className="mt-0.5">Recomendado: 400×400 px, fondo transparente o blanco</p>
          {logoUrl && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-1 text-[#B69A67] hover:text-[#A88A5A] font-medium"
            >
              Cambiar logo
            </button>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/svg+xml"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          if (inputRef.current) inputRef.current.value = "";
        }}
        className="hidden"
      />

      {error && <p className="text-xs text-[#C67B5C] mt-2">{error}</p>}
    </div>
  );
}
