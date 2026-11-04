"use client";

import { useState } from "react";
import { Plus, Package } from "lucide-react";
import { useRouter } from "next/navigation";
import { ProductForm } from "./product-form";
import { ProductDetailModal } from "./product-detail-modal";
import type { Product } from "./types";

type Category = { id: string; name: string };

type Props = {
  products: Product[];
  categories: Category[];
};

export function ProductsClient({ products, categories }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const router = useRouter();

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="font-[family-name:var(--font-playfair)] text-xl text-[#292725]">
            Catálogo
          </h2>
          <p className="text-sm text-[#82786E] mt-1">
            {products.length} producto{products.length !== 1 ? "s" : ""} en inventario
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nuevo producto
        </button>
      </div>

      {products.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#E8DFD3]">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#F0EBE3] mb-4">
            <Package className="w-7 h-7 text-[#B69A67]" />
          </div>
          <p className="text-[#82786E] text-sm">Aún no hay productos</p>
          <p className="text-[#C8BCAF] text-xs mt-1">
            Crea el primero para empezar a vender
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => {
            const totalStock = p.product_variants.reduce((sum, v) => sum + v.stock, 0);
            const primaryImage = p.product_images.find((img) => img.is_primary) ?? p.product_images[0];
            return (
              <button
                key={p.id}
                onClick={() => setSelected(p)}
                className="text-left bg-white rounded-xl border border-[#E8DFD3] overflow-hidden hover:border-[#B69A67] transition-colors"
              >
                <div className="aspect-square bg-[#F0EBE3]">
                  {primaryImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={primaryImage.storage_path}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="w-8 h-8 text-[#C8BCAF]" />
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <p className="font-medium text-[#292725] truncate">{p.name}</p>
                  <p className="text-xs text-[#82786E] truncate mt-0.5">
                    {p.categories?.name ?? "Sin categoría"}
                    {p.brand && ` · ${p.brand}`}
                  </p>
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-xs text-[#82786E]">
                      {p.product_variants.length} variante{p.product_variants.length !== 1 ? "s" : ""}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        totalStock > 0 ? "text-[#7D8F6B]" : "text-[#C67B5C]"
                      }`}
                    >
                      {totalStock} en stock
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {showForm && (
        <ProductForm
          categories={categories}
          onClose={() => setShowForm(false)}
          onCategoriesChanged={() => router.refresh()}
        />
      )}

      {selected && (
        <ProductDetailModal
          product={selected}
          categories={categories}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
