"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlus, X, Loader2, Star } from "lucide-react";
import {
  uploadProductImage,
  deleteProductImage,
  setPrimaryImage,
} from "./image-actions";

type ExistingImage = {
  id: string;
  storage_path: string;
  is_primary: boolean;
};

export type PendingImage = {
  tempId: string;
  file: File;
  preview: string;
};

type Props = {
  productId: string | null;
  existingImages: ExistingImage[];
  pendingImages: PendingImage[];
  onChangeExisting: (images: ExistingImage[]) => void;
  onChangePending: (images: PendingImage[]) => void;
};

export function ImageUploader({
  productId,
  existingImages,
  pendingImages,
  onChangeExisting,
  onChangePending,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const MAX_PENDING = 3;
  const MAX_SIZE = 2 * 1024 * 1024;

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    setError(null);

    const available = MAX_PENDING - pendingImages.length - existingImages.length;
    if (available <= 0) {
      setError(`Máximo ${MAX_PENDING} imágenes por producto`);
      return;
    }

    const toAdd = Array.from(files).slice(0, available);
    const tooBig = toAdd.find((f) => f.size > MAX_SIZE);
    if (tooBig) {
      setError(`"${tooBig.name}" excede 2MB. Comprime la imagen.`);
      return;
    }

    if (productId) {
      setUploading(true);
      for (const file of toAdd) {
        const formData = new FormData();
        formData.append("file", file);
        const result = await uploadProductImage(productId, formData);
        if (result.error) {
          setError(result.error);
        } else if (result.url) {
          onChangeExisting([
            ...existingImages,
            {
              id: crypto.randomUUID(),
              storage_path: result.url,
              is_primary: existingImages.length === 0,
            },
          ]);
        }
      }
      setUploading(false);
    } else {
      const newPending = toAdd.map((file) => ({
        tempId: crypto.randomUUID(),
        file,
        preview: URL.createObjectURL(file),
      }));
      onChangePending([...pendingImages, ...newPending]);
    }

    if (inputRef.current) inputRef.current.value = "";
  }

  function removePending(tempId: string) {
    const target = pendingImages.find((p) => p.tempId === tempId);
    if (target) URL.revokeObjectURL(target.preview);
    onChangePending(pendingImages.filter((p) => p.tempId !== tempId));
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteProductImage(id);
      if (!result.error) {
        onChangeExisting(existingImages.filter((img) => img.id !== id));
      }
    });
  }

  function handleSetPrimary(id: string) {
    if (!productId) return;
    startTransition(async () => {
      const result = await setPrimaryImage(id, productId);
      if (!result.error) {
        onChangeExisting(
          existingImages.map((img) => ({ ...img, is_primary: img.id === id }))
        );
      }
    });
  }

  const totalCount = existingImages.length + pendingImages.length;
  const atLimit = totalCount >= MAX_PENDING;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="block text-xs font-medium text-[#82786E] uppercase tracking-wider">
          Fotografías
        </label>
        <span className="text-[10px] text-[#82786E]">
          {totalCount} / {MAX_PENDING}
        </span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-3">
        {existingImages.map((img) => (
          <div
            key={img.id}
            className="relative aspect-square rounded-lg overflow-hidden border border-[#E8DFD3] bg-[#F0EBE3] group"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.storage_path}
              alt="Foto del producto"
              className="w-full h-full object-cover"
            />
            {img.is_primary && (
              <div className="absolute top-1.5 left-1.5 bg-[#B69A67] text-white text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider font-medium">
                Principal
              </div>
            )}
            <div className="absolute inset-0 bg-[#292725]/0 group-hover:bg-[#292725]/40 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
              {!img.is_primary && (
                <button
                  type="button"
                  onClick={() => handleSetPrimary(img.id)}
                  className="p-1.5 rounded-full bg-white text-[#292725] hover:bg-[#F0EBE3]"
                  aria-label="Marcar como principal"
                >
                  <Star className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDelete(img.id)}
                className="p-1.5 rounded-full bg-white text-[#C67B5C] hover:bg-[#F0EBE3]"
                aria-label="Eliminar imagen"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}

        {pendingImages.map((img, idx) => (
          <div
            key={img.tempId}
            className="relative aspect-square rounded-lg overflow-hidden border border-[#B69A67]/40 bg-[#F0EBE3] group"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.preview}
              alt="Vista previa"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-1.5 left-1.5 bg-[#B69A67]/90 text-white text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider font-medium">
              {idx === 0 ? "Principal" : "Nueva"}
            </div>
            <div className="absolute inset-0 bg-[#292725]/0 group-hover:bg-[#292725]/40 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
              <button
                type="button"
                onClick={() => removePending(img.tempId)}
                className="p-1.5 rounded-full bg-white text-[#C67B5C] hover:bg-[#F0EBE3]"
                aria-label="Quitar imagen"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}

        {!atLimit && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="aspect-square rounded-lg border-2 border-dashed border-[#C8BCAF] hover:border-[#B69A67] bg-[#F8F6F2] hover:bg-[#F0EBE3] flex flex-col items-center justify-center gap-1 transition-colors disabled:opacity-50"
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
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />

      {error && <p className="text-xs text-[#C67B5C] mt-2">{error}</p>}

      {!productId && pendingImages.length > 0 && (
        <p className="text-[10px] text-[#82786E] mt-2">
          Las imágenes se subirán al crear el producto
        </p>
      )}
    </div>
  );
}
