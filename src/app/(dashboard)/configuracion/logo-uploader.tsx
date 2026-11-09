"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, X, Upload, Trash2, Check } from "lucide-react";
import { uploadLogo, removeLogo } from "./logo-actions";
import { ConfirmDialog } from "@/components/confirm-dialog";

type Props = {
  logoUrl: string | null;
  onChange: (url: string | null) => void;
};

export function LogoUploader({ logoUrl, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showActions, setShowActions] = useState(false);
  const [showRemove, setShowRemove] = useState(false);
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
    startTransition(async () => {
      const result = await removeLogo();
      if (!result.error) onChange(null);
    });
    setShowRemove(false);
    setShowActions(false);
  }

  return (
    <div>
      <label className="block text-xs font-medium text-[#82786E] mb-2 uppercase tracking-wider">
        Logo del negocio
      </label>

      {logoUrl ? (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setShowActions(true)}
            className="relative w-full rounded-xl bg-[#F8F6F2] border border-[#E8DFD3] hover:border-[#B69A67] transition-colors p-4 flex items-center justify-center group"
            style={{ minHeight: "120px" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl}
              alt="Logo"
              className="max-w-[140px] max-h-[140px] object-contain"
            />
            <div className="absolute inset-0 bg-[#292725]/0 group-hover:bg-[#292725]/10 rounded-xl transition-colors flex items-center justify-center">
              <span className="opacity-0 group-hover:opacity-100 bg-white/95 text-[#292725] text-xs font-medium px-3 py-1.5 rounded-lg shadow-sm transition-opacity">
                Toca para editar
              </span>
            </div>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="w-24 h-24 rounded-lg border-2 border-dashed border-[#C8BCAF] hover:border-[#B69A67] bg-[#F8F6F2] hover:bg-[#F0EBE3] flex flex-col items-center justify-center gap-1 transition-colors disabled:opacity-50 shrink-0"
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
          <div className="flex-1 text-xs text-[#82786E]">
            <p className="font-medium text-[#292725]">JPG, PNG, WEBP o SVG</p>
            <p className="mt-0.5">Recomendado: 400×400 px, fondo transparente</p>
          </div>
        </div>
      )}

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

      {showActions && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#292725]/50 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowActions(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-white rounded-t-2xl sm:rounded-2xl border border-[#E8DFD3] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-[#E8DFD3]">
              <h3 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
                Opciones del logo
              </h3>
              <button
                onClick={() => setShowActions(false)}
                className="p-1.5 rounded-lg text-[#82786E] hover:bg-[#F0EBE3]"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 space-y-1">
              <button
                onClick={() => {
                  setShowActions(false);
                  inputRef.current?.click();
                }}
                className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-[#F0EBE3] transition-colors text-left"
              >
                <div className="w-9 h-9 rounded-full bg-[#B69A67]/10 flex items-center justify-center shrink-0">
                  <Upload className="w-4 h-4 text-[#B69A67]" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[#292725]">
                    Cambiar imagen
                  </p>
                  <p className="text-[10px] text-[#82786E]">
                    Subir otra imagen
                  </p>
                </div>
              </button>

              <button
                onClick={() => {
                  setShowActions(false);
                  setShowRemove(true);
                }}
                className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-[#C67B5C]/10 transition-colors text-left"
              >
                <div className="w-9 h-9 rounded-full bg-[#C67B5C]/10 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4 text-[#C67B5C]" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[#C67B5C]">
                    Eliminar logo
                  </p>
                  <p className="text-[10px] text-[#82786E]">
                    Quitar el logo del ticket
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={showRemove}
        title="Eliminar logo"
        message="¿Estás segura de eliminar el logo actual? Podrás subir uno nuevo cuando quieras."
        confirmLabel="Sí, eliminar"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={handleRemove}
        onCancel={() => setShowRemove(false)}
      />
    </div>
  );
}
