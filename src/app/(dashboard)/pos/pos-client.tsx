"use client";

import { useState, useMemo } from "react";
import {
  Search,
  ScanLine,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Package,
} from "lucide-react";
import { useCartStore } from "@/lib/store/cart-store";
import { useEffect } from "react";
import { playScanSound } from "@/lib/sounds";
import { QrScanner } from "./qr-scanner";
import { PaymentModal } from "./payment-modal";
import { TicketModal } from "./ticket-modal";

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
  const [showScanner, setShowScanner] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [completedSale, setCompletedSale] = useState<any>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Desbloquea el audio en iOS en el primer toque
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

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return variants.slice(0, 20);
    return variants
      .filter(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          v.products.name.toLowerCase().includes(q) ||
          v.barcode?.toLowerCase().includes(q) ||
          v.color?.toLowerCase().includes(q) ||
          v.size?.toLowerCase().includes(q)
      )
      .slice(0, 50);
  }, [query, variants]);

  function handleAdd(v: Variant) {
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
  }

  function handleScan(code: string) {
    setShowScanner(false);
    playScanSound();
    const cleaned = code.replace(/^SB:VAR:/, "");
    const found = variants.find(
      (v) =>
        v.qr_code === code ||
        v.qr_code?.endsWith(cleaned) ||
        v.id === cleaned ||
        v.barcode === code ||
        v.sku === code
    );
    if (found) {
      handleAdd(found);
    }
  }

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const total = Math.max(0, subtotal - discount);
  const totalItems = items.reduce((s, i) => s + i.quantity, 0);

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-4 lg:gap-6">
        <div>
          <div className="flex gap-2 mb-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#82786E]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nombre, SKU o color..."
                className="w-full h-12 pl-10 pr-4 rounded-lg border border-[#E8DFD3] bg-white text-[#292725] placeholder:text-[#C8BCAF] text-sm focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67]"
              />
            </div>
            <button
              onClick={() => setShowScanner(true)}
              className="h-12 px-4 rounded-lg bg-[#292725] hover:bg-[#3a3735] text-white text-sm font-medium transition-colors inline-flex items-center gap-2 shrink-0"
            >
              <ScanLine className="w-4 h-4" />
              <span className="hidden sm:inline">Escanear</span>
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-2xl border border-[#E8DFD3]">
              <Package className="w-8 h-8 text-[#C8BCAF] mx-auto mb-3" />
              <p className="text-sm text-[#82786E]">
                {query ? "No se encontraron productos" : "Aún no hay productos con stock"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
              {filtered.map((v) => {
                const img =
                  v.products.product_images.find((i) => i.is_primary) ??
                  v.products.product_images[0];
                const inCart = items.find((i) => i.variantId === v.id);
                return (
                  <button
                    key={v.id}
                    onClick={() => handleAdd(v)}
                    className="text-left bg-white rounded-xl border border-[#E8DFD3] hover:border-[#B69A67] transition-colors overflow-hidden group"
                  >
                    <div className="aspect-square bg-[#F0EBE3] relative">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={img.storage_path}
                          alt={v.products.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Package className="w-6 h-6 text-[#C8BCAF]" />
                        </div>
                      )}
                      {inCart && (
                        <div className="absolute top-1.5 right-1.5 bg-[#B69A67] text-white text-xs font-medium px-2 py-0.5 rounded-full">
                          {inCart.quantity}
                        </div>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-medium text-[#292725] truncate">
                        {v.products.name}
                      </p>
                      <p className="text-[10px] text-[#82786E] truncate mt-0.5">
                        {[v.size, v.color].filter(Boolean).join(" · ") || "—"}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-sm font-medium text-[#B69A67]">
                          ${v.price.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-[#82786E]">
                          {v.stock} pz
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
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

function CartPanel({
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
    <div className={`${className} bg-white rounded-2xl border border-[#E8DFD3] flex-col`}>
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

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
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
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-medium text-[#292725]">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => onIncrement(item.variantId)}
                    className="w-6 h-6 rounded flex items-center justify-center text-[#82786E] hover:bg-white"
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
}
