"use client";

import { useState, useTransition, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Pencil,
  Trash2,
  QrCode,
  Download,
  Plus,
  Loader2,
  Check,
  Package,
  AlertTriangle,
} from "lucide-react";
import {
  updateProduct,
  updateVariant,
  addVariant,
  deleteVariant,
  toggleVariantActive,
  archiveProduct,
} from "./actions";
import { generateSKU } from "./qr-utils";
import type { Product } from "./types";

type Props = {
  product: Product;
  categories: { id: string; name: string }[];
  onClose: () => void;
};

export function ProductDetailModal({ product, categories, onClose }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"info" | "variants" | "qrs">("info");

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292725]/50 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div className="min-h-full flex items-start sm:items-center justify-center p-0 sm:p-4">
        <div
          className="w-full sm:max-w-3xl bg-white sm:rounded-2xl shadow-2xl border border-[#E8DFD3] flex flex-col max-h-dvh sm:max-h-[90dvh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-start justify-between p-4 sm:p-5 border-b border-[#E8DFD3] shrink-0">
            <div className="min-w-0 pr-3">
              <h3 className="font-[family-name:var(--font-playfair)] text-lg sm:text-xl text-[#292725] truncate">
                {product.name}
              </h3>
              <p className="text-xs text-[#82786E] mt-0.5">
                {product.categories?.name ?? "Sin categoría"}
                {product.brand && ` · ${product.brand}`}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#82786E] hover:bg-[#F0EBE3] shrink-0"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 p-1 bg-[#F0EBE3] mx-4 sm:mx-5 mt-4 rounded-lg shrink-0">
            {[
              { v: "info", l: "Información" },
              { v: "variants", l: "Variantes" },
              { v: "qrs", l: "Etiquetas QR" },
            ].map((t) => (
              <button
                key={t.v}
                onClick={() => setTab(t.v as any)}
                className={`flex-1 h-9 rounded-md text-xs sm:text-sm font-medium transition-all ${
                  tab === t.v
                    ? "bg-white text-[#292725] shadow-sm"
                    : "text-[#82786E] hover:text-[#292725]"
                }`}
              >
                {t.l}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {tab === "info" && (
              <InfoTab product={product} categories={categories} onSaved={() => { router.refresh(); onClose(); }} />
            )}
            {tab === "variants" && (
              <VariantsTab product={product} />
            )}
            {tab === "qrs" && (
              <QrsTab product={product} />
            )}
          </div>

          {/* Footer con acciones */}
          <div className="p-4 sm:p-5 border-t border-[#E8DFD3] flex gap-2 shrink-0">
            <button
              onClick={async () => {
                if (confirm("¿Archivar este producto? No aparecerá en el POS pero se conserva el historial.")) {
                  await archiveProduct(product.id);
                  router.refresh();
                  onClose();
                }
              }}
              className="flex-1 h-11 rounded-lg border border-[#C67B5C]/30 text-[#C67B5C] text-sm font-medium hover:bg-[#C67B5C]/10 transition-colors inline-flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Archivar
            </button>
            <button
              onClick={onClose}
              className="flex-1 h-11 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors"
            >
              Listo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoTab({ product, categories, onSaved }: { product: Product; categories: { id: string; name: string }[]; onSaved: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description ?? "");
  const [brand, setBrand] = useState(product.brand ?? "");
  const [categoryId, setCategoryId] = useState(product.category_id ?? "");

  function handleSave() {
    setError(null);
    startTransition(async () => {
      const result = await updateProduct(product.id, {
        name: name.trim(),
        description: description.trim() || undefined,
        brand: brand.trim() || undefined,
        category_id: categoryId || null,
        variants: [],
      });
      if (result?.error) setError(result.error);
      else onSaved();
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider">
          Nombre
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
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
              <option key={c.id} value={c.id}>{c.name}</option>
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
            className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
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
          rows={3}
          className="w-full px-4 py-2.5 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] resize-none"
        />
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
          {error}
        </div>
      )}

      <button
        onClick={handleSave}
        disabled={isPending}
        className="w-full h-11 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
      >
        {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
        Guardar cambios
      </button>
    </div>
  );
}

function VariantsTab({ product }: { product: Product }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);

  return (
    <div className="space-y-3">
      {product.product_variants.map((v) => (
        <VariantRow key={v.id} variant={v} productName={product.name} />
      ))}

      {adding ? (
        <AddVariantForm
          productId={product.id}
          productName={product.name}
          onDone={() => { setAdding(false); router.refresh(); }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="w-full h-11 rounded-lg border-2 border-dashed border-[#C8BCAF] hover:border-[#B69A67] text-[#82786E] hover:text-[#B69A67] text-sm font-medium transition-colors inline-flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Agregar variante
        </button>
      )}
    </div>
  );
}

function VariantRow({ variant, productName }: { variant: any; productName: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [size, setSize] = useState(variant.size ?? "");
  const [color, setColor] = useState(variant.color ?? "");
  const [price, setPrice] = useState(String(variant.price));
  const [cost, setCost] = useState(String(variant.cost));
  const [stock, setStock] = useState(String(variant.stock));
  const [minStock, setMinStock] = useState(String(variant.min_stock));

  function handleSave() {
    setError(null);
    startTransition(async () => {
      const result = await updateVariant(variant.id, {
        size: size || null,
        color: color || null,
        price: parseFloat(price) || 0,
        cost: parseFloat(cost) || 0,
        stock: parseInt(stock) || 0,
        min_stock: parseInt(minStock) || 0,
      });
      if (result?.error) setError(result.error);
      else { setEditing(false); router.refresh(); }
    });
  }

  function handleDelete() {
    if (!confirm(`¿Eliminar la variante ${variant.sku}?`)) return;
    startTransition(async () => {
      const result = await deleteVariant(variant.id);
      if (result?.error) setError(result.error);
      else router.refresh();
    });
  }

  if (!editing) {
    return (
      <div className="p-3 rounded-lg bg-[#F8F6F2] border border-[#E8DFD3]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#292725]">
              {[variant.size, variant.color].filter(Boolean).join(" / ") || "Sin variante"}
            </p>
            <p className="text-[10px] text-[#82786E] font-mono mt-0.5">{variant.sku}</p>
            <div className="flex gap-3 mt-1 text-xs text-[#82786E]">
              <span>${Number(variant.price).toFixed(2)}</span>
              <span>Stock: {variant.stock}</span>
            </div>
          </div>
          <div className="flex gap-1 shrink-0">
            <button
              onClick={() => setEditing(true)}
              className="p-1.5 rounded text-[#82786E] hover:text-[#292725] hover:bg-[#F0EBE3]"
              aria-label="Editar"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleDelete}
              disabled={isPending}
              className="p-1.5 rounded text-[#82786E] hover:text-[#C67B5C] hover:bg-[#C67B5C]/10 disabled:opacity-50"
              aria-label="Eliminar"
            >
              {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
        {error && <p className="text-xs text-[#C67B5C] mt-2">{error}</p>}
      </div>
    );
  }

  return (
    <div className="p-3 rounded-lg bg-white border-2 border-[#B69A67] space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <input type="text" value={size} onChange={(e) => setSize(e.target.value)} placeholder="Talla" className="h-9 px-3 rounded border border-[#E8DFD3] text-sm" />
        <input type="text" value={color} onChange={(e) => setColor(e.target.value)} placeholder="Color" className="h-9 px-3 rounded border border-[#E8DFD3] text-sm" />
        <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Precio" className="h-9 px-3 rounded border border-[#E8DFD3] text-sm" />
        <input type="number" value={stock} onChange={(e) => setStock(e.target.value)} placeholder="Stock" className="h-9 px-3 rounded border border-[#E8DFD3] text-sm" />
        <input type="number" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Costo" className="h-9 px-3 rounded border border-[#E8DFD3] text-sm" />
        <input type="number" value={minStock} onChange={(e) => setMinStock(e.target.value)} placeholder="Stock mín." className="h-9 px-3 rounded border border-[#E8DFD3] text-sm" />
      </div>
      {error && <p className="text-xs text-[#C67B5C]">{error}</p>}
      <div className="flex gap-2">
        <button onClick={() => setEditing(false)} className="flex-1 h-9 rounded border border-[#E8DFD3] text-xs text-[#82786E]">Cancelar</button>
        <button onClick={handleSave} disabled={isPending} className="flex-1 h-9 rounded bg-[#B69A67] text-white text-xs disabled:opacity-60">
          {isPending ? <Loader2 className="w-3 h-3 animate-spin mx-auto" /> : "Guardar"}
        </button>
      </div>
    </div>
  );
}

function AddVariantForm({ productId, productName, onDone, onCancel }: { productId: string; productName: string; onDone: () => void; onCancel: () => void }) {
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave() {
    setError(null);
    if (!sku.trim() || !price) { setError("SKU y precio son obligatorios"); return; }
    startTransition(async () => {
      const result = await addVariant(productId, {
        sku: sku.trim(),
        size: size || undefined,
        color: color || undefined,
        price: parseFloat(price) || 0,
        cost: 0,
        stock: parseInt(stock) || 0,
        min_stock: 0,
      });
      if (result?.error) setError(result.error);
      else onDone();
    });
  }

  return (
    <div className="p-3 rounded-lg bg-white border-2 border-[#B69A67] space-y-2">
      <p className="text-xs font-medium text-[#292725]">Nueva variante</p>
      <div className="grid grid-cols-2 gap-2">
        <input type="text" value={size} onChange={(e) => setSize(e.target.value)} placeholder="Talla" className="h-9 px-3 rounded border border-[#E8DFD3] text-sm" />
        <input type="text" value={color} onChange={(e) => setColor(e.target.value)} placeholder="Color" className="h-9 px-3 rounded border border-[#E8DFD3] text-sm" />
        <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Precio *" className="h-9 px-3 rounded border border-[#E8DFD3] text-sm" />
        <input type="number" value={stock} onChange={(e) => setStock(e.target.value)} placeholder="Stock" className="h-9 px-3 rounded border border-[#E8DFD3] text-sm" />
      </div>
      <div className="flex gap-2">
        <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU *" className="flex-1 h-9 px-3 rounded border border-[#E8DFD3] text-sm font-mono" />
        <button
          onClick={() => setSku(generateSKU(productName, size, color))}
          className="h-9 px-3 rounded bg-[#F0EBE3] text-xs text-[#82786E]"
        >
          Auto
        </button>
      </div>
      {error && <p className="text-xs text-[#C67B5C]">{error}</p>}
      <div className="flex gap-2">
        <button onClick={onCancel} className="flex-1 h-9 rounded border border-[#E8DFD3] text-xs text-[#82786E]">Cancelar</button>
        <button onClick={handleSave} disabled={isPending} className="flex-1 h-9 rounded bg-[#B69A67] text-white text-xs disabled:opacity-60">
          {isPending ? <Loader2 className="w-3 h-3 animate-spin mx-auto" /> : "Crear"}
        </button>
      </div>
    </div>
  );
}

function QrsTab({ product }: { product: Product }) {
  return (
    <div>
      <p className="text-sm text-[#82786E] mb-4">
        Cada variante tiene un código QR único. Descárgalo o imprímelo para pegar la etiqueta en la prenda y escanearla en el punto de venta.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {product.product_variants.map((v) => (
          <QrCard key={v.id} variant={v} productName={product.name} />
        ))}
      </div>
    </div>
  );
}

function QrCard({ variant, productName }: { variant: any; productName: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [includeDetails, setIncludeDetails] = useState(true);
  const { generateQRLabel, downloadDataUrl, buildQRFilename } = useQRLabel();

  useEffect(() => {
    async function generate() {
      setLoading(true);
      try {
        const url = await generateQRLabel({
          qrContent: variant.qr_code || `SB:VAR:${variant.id}`,
          productName,
          size: variant.size,
          color: variant.color,
          price: Number(variant.price),
          sku: variant.sku,
          includeDetails,
        });
        setDataUrl(url);
      } finally {
        setLoading(false);
      }
    }
    generate();
  }, [variant, productName, includeDetails, generateQRLabel]);

  function handleDownload() {
    if (!dataUrl) return;
    const filename = buildQRFilename(
      productName,
      variant.size,
      variant.color,
      variant.sku,
      includeDetails
    );
    downloadDataUrl(dataUrl, filename);
  }

  return (
    <div className="p-3 rounded-lg border border-[#E8DFD3] bg-white">
      <div className="flex gap-1 p-0.5 bg-[#F0EBE3] rounded-lg mb-2">
        <button
          type="button"
          onClick={() => setIncludeDetails(false)}
          className={`flex-1 h-7 rounded text-[10px] font-medium transition-all ${
            !includeDetails
              ? "bg-white text-[#292725] shadow-sm"
              : "text-[#82786E]"
          }`}
        >
          Solo QR
        </button>
        <button
          type="button"
          onClick={() => setIncludeDetails(true)}
          className={`flex-1 h-7 rounded text-[10px] font-medium transition-all ${
            includeDetails
              ? "bg-white text-[#292725] shadow-sm"
              : "text-[#82786E]"
          }`}
        >
          Con detalles
        </button>
      </div>

      <div className="aspect-square bg-white rounded flex items-center justify-center mb-2 overflow-hidden">
        {loading || !dataUrl ? (
          <Loader2 className="w-6 h-6 text-[#B69A67] animate-spin" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={dataUrl}
            alt={`QR ${variant.sku}`}
            className="w-full h-full object-contain"
          />
        )}
      </div>

      <button
        onClick={handleDownload}
        disabled={!dataUrl || loading}
        className="w-full mt-2 h-9 rounded bg-[#B69A67] hover:bg-[#A88A5A] text-white text-xs font-medium transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1"
      >
        <Download className="w-3 h-3" />
        Descargar QR
      </button>
    </div>
  );
}

// Hook que envuelve las utilidades de QR para no repetir imports
function useQRLabel() {
  const generateQRLabel = useMemo(
    () =>
      async (data: {
        qrContent: string;
        productName: string;
        size?: string | null;
        color?: string | null;
        price?: number;
        sku?: string;
        includeDetails: boolean;
      }) => {
        const { generateQRLabel } = await import("@/lib/qr-label");
        return generateQRLabel(data);
      },
    []
  );

  const downloadDataUrl = useMemo(
    () =>
      async (dataUrl: string, filename: string) => {
        const { downloadDataUrl } = await import("@/lib/qr-label");
        downloadDataUrl(dataUrl, filename);
      },
    []
  );

  const buildQRFilename = useMemo(
    () =>
      (
        productName: string,
        size: string | null,
        color: string | null,
        sku: string,
        includeDetails: boolean
      ) => {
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
      },
    []
  );

  return { generateQRLabel, downloadDataUrl, buildQRFilename };
}
