"use client";

import { useState, useMemo } from "react";
import { Plus, Package, Search, X, Filter } from "lucide-react";
import { useRouter } from "next/navigation";
import { ProductForm } from "./product-form";
import { ProductDetailModal } from "./product-detail-modal";
import type { Product } from "./types";

type Category = { id: string; name: string };

type Props = {
  products: Product[];
  categories: Category[];
  activeCategoryId: string | null;
};

export function ProductsClient({ products, categories, activeCategoryId }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string | null>(activeCategoryId);
  const router = useRouter();

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return products.filter((p) => {
      if (filterCategory && p.category_id !== filterCategory) return false;
      if (!q) return true;

      // Buscar por nombre del producto
      if (p.name.toLowerCase().includes(q)) return true;

      // Buscar por marca
      if (p.brand?.toLowerCase().includes(q)) return true;

      // Buscar por categoría
      if (p.categories?.name.toLowerCase().includes(q)) return true;

      // Buscar por SKU o color o talla en variantes
      return p.product_variants.some(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          v.color?.toLowerCase().includes(q) ||
          v.size?.toLowerCase().includes(q)
      );
    });
  }, [products, search, filterCategory]);

  function selectCategory(id: string | null) {
    setFilterCategory(id);
    if (id) {
      router.push(`/productos?categoria=${id}`);
    } else {
      router.push(`/productos`);
    }
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
        <div>
          <h2 className="font-[family-name:var(--font-playfair)] text-xl text-[#292725]">
            Catálogo
          </h2>
          <p className="text-sm text-[#82786E] mt-1">
            {filtered.length} producto{filtered.length !== 1 ? "s" : ""}
            {filterCategory && categories.find((c) => c.id === filterCategory) && (
              <> en {categories.find((c) => c.id === filterCategory)?.name}</>
            )}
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

      {/* Buscador */}
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#82786E]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre, color, SKU, categoría..."
          className="w-full h-11 pl-10 pr-10 rounded-lg border border-[#E8DFD3] bg-white text-[#292725] placeholder:text-[#C8BCAF] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#82786E] hover:bg-[#F0EBE3]"
            aria-label="Limpiar"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Filtros por categoría */}
      {categories.length > 0 && (
        <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1 -mx-1 px-1">
          <Filter className="w-4 h-4 text-[#82786E] shrink-0" />
          <button
            onClick={() => selectCategory(null)}
            className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
              !filterCategory
                ? "bg-[#292725] text-white"
                : "bg-[#F0EBE3] text-[#82786E] hover:bg-[#E8DFD3]"
            }`}
          >
            Todas
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => selectCategory(c.id)}
              className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                filterCategory === c.id
                  ? "bg-[#292725] text-white"
                  : "bg-[#F0EBE3] text-[#82786E] hover:bg-[#E8DFD3]"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#E8DFD3]">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#F0EBE3] mb-4">
            <Package className="w-7 h-7 text-[#B69A67]" />
          </div>
          <p className="text-[#82786E] text-sm">
            {search || filterCategory
              ? "No hay productos que coincidan"
              : "Aún no hay productos"}
          </p>
          <p className="text-[#C8BCAF] text-xs mt-1">
            {search || filterCategory
              ? "Prueba con otra búsqueda o categoría"
              : "Crea el primero para empezar a vender"}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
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
