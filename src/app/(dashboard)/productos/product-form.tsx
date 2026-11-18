"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { 
  Plus,
  Trash2,
  Loader2,
  Check,
  Sparkles,
  X,
  ChevronDown,
} from "lucide-react";
import { createProduct } from "./actions";
import { generateSKU } from "./qr-utils";
import { createClient } from "@/lib/supabase/client";
import { ImageUploader, type PendingImage } from "./image-uploader";
import { uploadPendingImages } from "./image-actions";
import type { VariantInput } from "./validators";

type Category = { id: string; name: string };

type ExistingImage = {
  id: string;
  storage_path: string;
  is_primary: boolean;
};

type Props = {
  categories: Category[];
  onClose: () => void;
  onCategoriesChanged?: () => void;
};

const emptyVariant = (): VariantInput => ({
  size: "",
  color: "",
  sku: "",
  barcode: "",
  price: 0,
  cost: 0,
  stock: 0,
  min_stock: 0,
});

export function ProductForm({ categories, onClose, onCategoriesChanged }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [brand, setBrand] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [variants, setVariants] = useState<VariantInput[]>([emptyVariant()]);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [existingImages, setExistingImages] = useState<ExistingImage[]>([]);
  const [productId, setProductId] = useState<string | null>(null);
  const [clientRequestId] = useState(() => crypto.randomUUID());

  function updateVariant(index: number, patch: Partial<VariantInput>) {
    setVariants((prev) =>
      prev.map((v, i) => (i === index ? { ...v, ...patch } : v))
    );
  }

  function addVariant() {
    setVariants((prev) => [...prev, emptyVariant()]);
  }

  function removeVariant(index: number) {
    if (variants.length === 1) return;
    setVariants((prev) => prev.filter((_, i) => i !== index));
  }

  async function autoGenerateSKU(index: number) {
    try {
      const supabase = createClient();
      // Genera hasta 12 candidatos y devuelve el primero que no exista
      for (let attempt = 0; attempt < 12; attempt++) {
        const sku = generateSKU();
        const { data } = await supabase
          .from("product_variants")
          .select("id")
          .eq("sku", sku)
          .maybeSingle();
        if (!data) {
          updateVariant(index, { sku });
          return;
        }
      }
      setError("No se pudo generar un SKU único. Intenta de nuevo.");
    } catch (e) {
      // Si falla la red, igual asigna uno (el backend validará)
      updateVariant(index, { sku: generateSKU() });
    }
  }

  function handleSave() {
    setError(null);

    if (!name.trim()) {
      setError("El nombre del producto es requerido");
      return;
    }
    if (variants.some((v) => !v.sku.trim())) {
      setError("Cada variante necesita un SKU. Usa el botón Auto.");
      return;
    }
    if (variants.some((v) => v.price <= 0)) {
      setError("Cada variante necesita un precio mayor a cero");
      return;
    }

    startTransition(async () => {
      try {
        const result = await createProduct({
          name: name.trim(),
          description: description.trim() || undefined,
          brand: brand.trim() || undefined,
          category_id: categoryId || null,
          variants: variants.map((v) => ({
            ...v,
            size: v.size?.trim() || undefined,
            color: v.color?.trim() || undefined,
            barcode: v.barcode?.trim() || undefined,
          })),
          client_request_id: clientRequestId,
        });

        if (result.error) {
          setError(result.error);
          return;
        }

        if (result.productId && pendingImages.length > 0) {
          const formData = new FormData();
          for (const img of pendingImages) {
            formData.append("files", img.file);
          }
          await uploadPendingImages(result.productId, formData);
          for (const img of pendingImages) URL.revokeObjectURL(img.preview);
        }

        setProductId(result.productId!);
        router.refresh();
        setTimeout(() => {
          onClose();
          router.refresh();
        }, 400);
      } catch (e) {
        setError("Error de conexión. Revisa tu internet e intenta de nuevo.");
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292725]/50 backdrop-blur-sm overflow-y-auto overscroll-contain"
      onClick={productId ? undefined : onClose}
    >
      <div className="min-h-full flex items-start sm:items-center justify-center p-0 sm:p-4">
        <div
          className="w-full sm:max-w-2xl bg-white sm:rounded-2xl shadow-2xl border border-[#E8DFD3] flex flex-col max-h-dvh sm:max-h-[90dvh]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between p-4 sm:p-5 border-b border-[#E8DFD3] bg-white shrink-0">
            <div className="min-w-0 pr-3">
              <h3 className="font-[family-name:var(--font-playfair)] text-lg sm:text-xl text-[#292725] truncate">
                Nuevo producto
              </h3>
              <p className="text-xs text-[#82786E] mt-0.5">
                Completa los datos, agrega variantes y fotos
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 -mr-1.5 rounded-lg text-[#82786E] hover:bg-[#F0EBE3] shrink-0"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            <ImageUploader
              productId={productId}
              existingImages={existingImages}
              pendingImages={pendingImages}
              onChangeExisting={setExistingImages}
              onChangePending={setPendingImages}
            />

            <div className="h-px bg-[#E8DFD3]" />

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                  Nombre del producto *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Blusa satinada manga larga"
                  className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                    Categoría
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                  >
                    <option value="">Sin categoría</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                    Marca
                  </label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Opcional"
                    className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
                  Descripción
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Material, cuidados, detalles..."
                  className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
                />
              </div>
            </div>

            <div className="h-px bg-[#E8DFD3]" />

            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <label className="block text-xs font-medium text-[#82786E] uppercase tracking-wider">
                    Variantes
                  </label>
                  <p className="text-[10px] text-[#82786E] mt-0.5">
                    Talla, color, SKU, precio, stock
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addVariant}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#F0EBE3] text-[#82786E] hover:text-[#B69A67] hover:bg-[#E8DFD3] text-xs font-medium transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar
                </button>
              </div>

              <div className="space-y-2.5">
                {variants.map((v, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-medium text-[#82786E] uppercase tracking-wider">
                        Variante {i + 1}
                      </span>
                      {variants.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeVariant(i)}
                          className="p-1 rounded text-[#C67B5C] hover:bg-[#C67B5C]/10"
                          aria-label="Eliminar variante"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={v.size ?? ""}
                        onChange={(e) =>
                          updateVariant(i, { size: e.target.value })
                        }
                        placeholder="Talla"
                        className="h-10 px-3 rounded-lg border border-[#E8DFD3] bg-white text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                      />
                      <input
                        type="text"
                        value={v.color ?? ""}
                        onChange={(e) =>
                          updateVariant(i, { color: e.target.value })
                        }
                        placeholder="Color"
                        className="h-10 px-3 rounded-lg border border-[#E8DFD3] bg-white text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                      />
                      <input
                        type="number"
                        value={v.price || ""}
                        onChange={(e) =>
                          updateVariant(i, {
                            price: parseFloat(e.target.value) || 0,
                          })
                        }
                        placeholder="Precio MXN"
                        min="0"
                        step="0.01"
                        className="h-10 px-3 rounded-lg border border-[#E8DFD3] bg-white text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                      />
                      <input
                        type="number"
                        value={v.stock || ""}
                        onChange={(e) =>
                          updateVariant(i, {
                            stock: parseInt(e.target.value) || 0,
                          })
                        }
                        placeholder="Stock"
                        min="0"
                        className="h-10 px-3 rounded-lg border border-[#E8DFD3] bg-white text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                      />
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={v.sku}
                        onChange={(e) => updateVariant(i, { sku: e.target.value })}
                        placeholder="SKU"
                        className="flex-1 h-10 px-3 rounded-lg border border-[#E8DFD3] bg-white text-[#292725] text-sm font-mono placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                      />
                      <button
                        type="button"
                        onClick={() => autoGenerateSKU(i)}
                        className="inline-flex items-center gap-1 h-10 px-3 rounded-lg bg-[#F0EBE3] text-[#82786E] hover:text-[#B69A67] hover:bg-[#E8DFD3] text-xs font-medium transition-colors shrink-0"
                        title="Generar SKU"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Auto
                      </button>
                    </div>

                    {showAdvanced && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <input
                          type="number"
                          value={v.cost || ""}
                          onChange={(e) =>
                            updateVariant(i, {
                              cost: parseFloat(e.target.value) || 0,
                            })
                          }
                          placeholder="Costo MXN"
                          min="0"
                          step="0.01"
                          className="h-10 px-3 rounded-lg border border-[#E8DFD3] bg-white text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                        />
                        <input
                          type="number"
                          value={v.min_stock || ""}
                          onChange={(e) =>
                            updateVariant(i, {
                              min_stock: parseInt(e.target.value) || 0,
                            })
                          }
                          placeholder="Stock mínimo"
                          min="0"
                          className="h-10 px-3 rounded-lg border border-[#E8DFD3] bg-white text-[#292725] text-sm placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="mt-3 inline-flex items-center gap-1 text-xs text-[#82786E] hover:text-[#B69A67] transition-colors"
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showAdvanced ? "rotate-180" : ""
                  }`}
                />
                {showAdvanced ? "Ocultar" : "Mostrar"} costo y stock mínimo
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
                {error}
              </div>
            )}
          </div>

          <div className="p-4 sm:p-5 border-t border-[#E8DFD3] bg-white flex gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="flex-1 h-11 rounded-lg border border-[#E8DFD3] text-[#82786E] text-sm font-medium hover:bg-[#F0EBE3] transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending || !!productId}
              className="flex-1 h-11 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {isPending || productId ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              {productId ? "Guardado" : "Crear producto"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
