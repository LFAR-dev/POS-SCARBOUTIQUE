"use client";

import { useState, useMemo, useEffect, useRef, memo, useCallback } from "react";
import {
  Search,
  ScanLine,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Package,
  X,
} from "lucide-react";
import { useCartStore } from "@/lib/store/cart-store";
import { playScanSound } from "@/lib/sounds";
import { QrScanner } from "./qr-scanner";
import { PaymentModal } from "./payment-modal";
import { TicketModal } from "./ticket-modal";
import { CategorySelector } from "@/components/pos/CategorySelector";

type Variant = {
  id: string;
  product_id: string;
  sku: string;
  barcode: string | null;
  size: string | null;
  color: string | null;
  price: number;
  cost: number;
  stock: number;
  qr_code: string | null;
  products: {
    id: string;
    name: string;
    categories: { id: string; name: string } | null;
    product_images: { storage_path: string; is_primary: boolean }[];
  };
};

type Props = {
  variants: Variant[];
  settings: any;
};

export function PosClient({ variants, settings }: Props) {
  const [query, setQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null
  );
  const [showScanner, setShowScanner] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [completedSale, setCompletedSale] = useState<any>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Desbloquea audio en iOS
  useEffect(() => {
    const handler = async () => {
      const { unlockAudio } = await import("@/lib/sounds");
      unlockAudio();
      document.removeEventListener("touchstart", handler);
      document.removeEventListener("click", handler);
    };
    document.addEventListener("touchstart", handler, { once: true });
    document.addEventListener("click", handler, { once: true });
    return () => {
      document.removeEventListener("touchstart", handler);
      document.removeEventListener("click", handler);
    };
  }, []);

  const { items, addItem, incrementQty, decrementQty, removeItem, discount } =
    useCartStore();

  // Filtro optimizado (categoría + búsqueda unificada)
  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    let list = variants;
    if (selectedCategoryId) {
      list = list.filter(
        (v) => v.products.categories?.id === selectedCategoryId
      );
    }
    if (!q) return list.slice(0, 60);
    return list
      .filter(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          v.products.name.toLowerCase().includes(q) ||
          v.barcode?.toLowerCase().includes(q) ||
          v.qr_code?.toLowerCase().includes(q) ||
          v.color?.toLowerCase().includes(q) ||
          v.size?.toLowerCase().includes(q)
      )
      .slice(0, 80);
  }, [query, variants, selectedCategoryId]);

  const handleAdd = useCallback(
    (v: Variant) => {
      playScanSound();
      const primaryImage = v.products.product_images.find((i) => i.is_primary);
      const imageUrl =
        primaryImage?.storage_path ?? v.products.product_images[0]?.storage_path;
      addItem({
        variantId: v.id,
        productId: v.product_id,
        productName: v.products.name,
        variantDescription: [v.size, v.color].filter(Boolean).join(" / "),
        sku: v.sku,
        price: v.price,
        cost: v.cost,
        stock: v.stock,
        imageUrl,
      });
      setTimeout(() => searchInputRef.current?.focus(), 50);
    },
    [addItem]
  );

  // Escáner: QR, SKU, barcode, id de variante
  const handleScan = useCallback(
    (code: string) => {
      setShowScanner(false);
      playScanSound();
      const raw = code.trim();
      const cleaned = raw.replace(/^SB:VAR:/, "");
      const found = variants.find(
        (v) =>
          v.qr_code === raw ||
          v.qr_code?.endsWith(cleaned) ||
          v.id === cleaned ||
          v.barcode === raw ||
          v.sku === raw ||
          v.sku.toLowerCase() === raw.toLowerCase()
      );
      if (found) {
        handleAdd(found);
      } else {
        setQuery(raw);
        searchInputRef.current?.focus();
      }
    },
    [variants, handleAdd]
  );

  // Enter en buscador: match exacto primero
  const handleSearchSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const raw = query.trim();
      if (!raw) return;
      const cleaned = raw.replace(/^SB:VAR:/, "");
      const exact = variants.find(
        (v) =>
          v.qr_code === raw ||
          v.qr_code?.endsWith(cleaned) ||
          v.id === cleaned ||
          v.barcode === raw ||
          v.sku === raw
      );
      if (exact) {
        handleAdd(exact);
        setQuery("");
      } else if (filtered.length === 1) {
        handleAdd(filtered[0]);
        setQuery("");
      }
    },
    [query, variants, filtered, handleAdd]
  );

  const subtotal = useMemo(
    () => items.reduce((s, i) => s + i.price * i.quantity, 0),
    [items]
  );
  const total = Math.max(0, subtotal - discount);
  const totalItems = useMemo(
    () => items.reduce((s, i) => s + i.quantity, 0),
    [items]
  );

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-4 lg:gap-6">
        <div className="min-w-0">
          {/* Barra superior: categorías + buscador + escáner */}
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <div className="sm:w-auto">
              <CategorySelector
                variants={variants}
                selectedCategoryId={selectedCategoryId}
                onSelectCategory={setSelectedCategoryId}
              />
            </div>
            <div className="flex flex-1 gap-2 min-w-0">
              <form
                onSubmit={handleSearchSubmit}
                className="relative flex-1 min-w-0"
              >
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#82786E]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  inputMode="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Escanea QR/SKU o busca por nombre, código…"
                  className="w-full h-11 pl-10 pr-10 rounded-lg border border-[#E8DFD3] bg-white text-[#292725] placeholder:text-[#C8BCAF] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded text-[#82786E] hover:bg-[#F0EBE3]"
                    aria-label="Limpiar búsqueda"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </form>
              <button
                onClick={() => setShowScanner(true)}
                className="h-11 px-3 sm:px-4 rounded-lg bg-[#292725] hover:bg-[#3a3735] text-white text-sm font-medium transition-colors inline-flex items-center gap-2 shrink-0"
                aria-label="Abrir escáner"
              >
                <ScanLine className="w-4 h-4" />
                <span className="hidden sm:inline">Escanear</span>
              </button>
            </div>
          </div>

          {/* Grid de productos */}
          {filtered.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-2xl border border-[#E8DFD3]">
              <Package className="w-8 h-8 text-[#C8BCAF] mx-auto mb-3" />
              <p className="text-sm text-[#82786E]">
                {query || selectedCategoryId
                  ? "No se encontraron productos"
                  : "Aún no hay productos con stock"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-3">
              {filtered.map((v) => (
                <ProductCard
                  key={v.id}
                  variant={v}
                  inCartQty={
                    items.find((i) => i.variantId === v.id)?.quantity ?? 0
                  }
                  onAdd={handleAdd}
                />
              ))}
            </div>
          )}
        </div>

        <CartPanel
          className="hidden lg:flex"
          items={items}
          subtotal={subtotal}
          discount={discount}
          total={total}
          onIncrement={incrementQty}
          onDecrement={decrementQty}
          onRemove={removeItem}
          onCheckout={() => setShowPayment(true)}
        />
      </div>

      {totalItems > 0 && (
        <button
          onClick={() => setMobileCartOpen(true)}
          className="lg:hidden fixed bottom-4 left-4 right-4 h-14 rounded-xl bg-[#292725] text-white text-sm font-medium shadow-2xl flex items-center justify-between px-5 z-30"
        >
          <span className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            {totalItems} {totalItems === 1 ? "artículo" : "artículos"}
          </span>
          <span className="font-[family-name:var(--font-playfair)] text-lg">
            ${total.toFixed(2)}
          </span>
        </button>
      )}

      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div
            className="absolute inset-0 bg-[#292725]/50"
            onClick={() => setMobileCartOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[90dvh] bg-white rounded-t-2xl flex flex-col">
            <CartPanel
              className="flex-1"
              items={items}
              subtotal={subtotal}
              discount={discount}
              total={total}
              onIncrement={incrementQty}
              onDecrement={decrementQty}
              onRemove={removeItem}
              onCheckout={() => {
                setMobileCartOpen(false);
                setShowPayment(true);
              }}
              onClose={() => setMobileCartOpen(false)}
            />
          </div>
        </div>
      )}

      {showScanner && (
        <QrScanner onScan={handleScan} onClose={() => setShowScanner(false)} />
      )}

      {showPayment && (
        <PaymentModal
          onClose={() => setShowPayment(false)}
          onSuccess={(sale) => {
            setShowPayment(false);
            setCompletedSale(sale);
          }}
        />
      )}

      {completedSale && (
        <TicketModal
          sale={completedSale}
          settings={settings}
          onClose={() => setCompletedSale(null)}
        />
      )}
    </>
  );
}

// ─── Tarjeta de producto (memoizada para evitar re-renders) ──
const ProductCard = memo(function ProductCard({
  variant,
  inCartQty,
  onAdd,
}: {
  variant: Variant;
  inCartQty: number;
  onAdd: (v: Variant) => void;
}) {
  const img =
    variant.products.product_images.find((i) => i.is_primary) ??
    variant.products.product_images[0];
  return (
    <button
      onClick={() => onAdd(variant)}
      className="text-left bg-white rounded-xl border border-[#E8DFD3] hover:border-[#B69A67] transition-colors overflow-hidden group min-w-0"
    >
      <div className="aspect-square bg-[#F0EBE3] relative">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={img.storage_path}
            alt={variant.products.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="w-6 h-6 text-[#C8BCAF]" />
          </div>
        )}
        {inCartQty > 0 && (
          <div className="absolute top-1.5 right-1.5 bg-[#B69A67] text-white text-xs font-medium px-2 py-0.5 rounded-full">
            {inCartQty}
          </div>
        )}
      </div>
      <div className="p-2 sm:p-3">
        <p className="text-xs sm:text-sm font-medium text-[#292725] truncate">
          {variant.products.name}
        </p>
        <p className="text-[10px] text-[#82786E] truncate mt-0.5">
          {[variant.size, variant.color].filter(Boolean).join(" · ") || "—"}
        </p>
        <div className="flex items-center justify-between mt-1.5 sm:mt-2 gap-1">
          <span className="text-xs sm:text-sm font-medium text-[#B69A67] truncate">
            ${variant.price.toFixed(2)}
          </span>
          <span className="text-[10px] text-[#82786E] shrink-0">
            {variant.stock} pz
          </span>
        </div>
      </div>
    </button>
  );
});

// ─── Carrito ────────────────────────────────────────────────
const CartPanel = memo(function CartPanel({
  className = "",
  items,
  subtotal,
  discount,
  total,
  onIncrement,
  onDecrement,
  onRemove,
  onCheckout,
  onClose,
}: {
  className?: string;
  items: any[];
  subtotal: number;
  discount: number;
  total: number;
  onIncrement: (id: string) => void;
  onDecrement: (id: string) => void;
  onRemove: (id: string) => void;
  onCheckout: () => void;
  onClose?: () => void;
}) {
  return (
    <div
      className={`${className} bg-white rounded-2xl border border-[#E8DFD3] flex-col min-w-0`}
    >
      <div className="flex items-center justify-between p-4 border-b border-[#E8DFD3]">
        <h2 className="font-[family-name:var(--font-playfair)] text-lg text-[#292725]">
          Carrito
        </h2>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#82786E] hover:bg-[#F0EBE3]"
            aria-label="Cerrar"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 overscroll-contain">
        {items.length === 0 ? (
          <div className="text-center py-12">
            <ShoppingCart className="w-8 h-8 text-[#C8BCAF] mx-auto mb-3" />
            <p className="text-sm text-[#82786E]">El carrito está vacío</p>
            <p className="text-xs text-[#C8BCAF] mt-1">
              Escanea o busca productos para comenzar
            </p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.variantId} className="flex gap-3">
              <div className="w-14 h-14 rounded-lg bg-[#F0EBE3] overflow-hidden shrink-0">
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package className="w-5 h-5 text-[#C8BCAF]" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[#292725] truncate">
                  {item.productName}
                </p>
                <p className="text-[10px] text-[#82786E] truncate">
                  {item.variantDescription || item.sku}
                </p>
                <p className="text-sm font-medium text-[#B69A67] mt-1">
                  ${(item.price * item.quantity).toFixed(2)}
                </p>
              </div>
              <div className="flex flex-col items-center justify-between shrink-0">
                <button
                  onClick={() => onRemove(item.variantId)}
                  className="p-1 rounded text-[#C67B5C] hover:bg-[#C67B5C]/10"
                  aria-label="Eliminar"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <div className="flex items-center gap-1 bg-[#F0EBE3] rounded-lg p-0.5">
                  <button
                    onClick={() => onDecrement(item.variantId)}
                    className="w-6 h-6 rounded flex items-center justify-center text-[#82786E] hover:bg-white"
                    aria-label="Restar"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-medium text-[#292725]">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => onIncrement(item.variantId)}
                    className="w-6 h-6 rounded flex items-center justify-center text-[#82786E] hover:bg-white"
                    aria-label="Sumar"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {items.length > 0 && (
        <div className="border-t border-[#E8DFD3] p-4 space-y-3">
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-[#82786E]">
              <span>Subtotal</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-[#C67B5C]">
                <span>Descuento</span>
                <span>-${discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-[#E8DFD3]">
              <span className="font-medium text-[#292725]">Total</span>
              <span className="font-[family-name:var(--font-playfair)] text-xl text-[#292725]">
                ${total.toFixed(2)}
              </span>
            </div>
          </div>

          <button
            onClick={onCheckout}
            className="w-full h-12 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] text-white text-sm font-medium transition-colors"
          >
            Cobrar ${total.toFixed(2)}
          </button>
        </div>
      )}
    </div>
  );
});
