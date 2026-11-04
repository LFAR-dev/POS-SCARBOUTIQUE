"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type CartItem = {
  variantId: string;
  productId: string;
  productName: string;
  variantDescription: string;
  sku: string;
  price: number;
  cost: number;
  stock: number;
  quantity: number;
  imageUrl?: string;
};

type CartState = {
  items: CartItem[];
  discount: number;
  addItem: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  incrementQty: (variantId: string) => void;
  decrementQty: (variantId: string) => void;
  removeItem: (variantId: string) => void;
  clear: () => void;
  setDiscount: (amount: number) => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      discount: 0,

      addItem: (item, qty = 1) => {
        const existing = get().items.find((i) => i.variantId === item.variantId);
        if (existing) {
          const newQty = Math.min(existing.quantity + qty, item.stock);
          set({
            items: get().items.map((i) =>
              i.variantId === item.variantId ? { ...i, quantity: newQty } : i
            ),
          });
        } else {
          set({
            items: [...get().items, { ...item, quantity: Math.min(qty, item.stock) }],
          });
        }
      },

      incrementQty: (variantId) => {
        set({
          items: get().items.map((i) =>
            i.variantId === variantId
              ? { ...i, quantity: Math.min(i.quantity + 1, i.stock) }
              : i
          ),
        });
      },

      decrementQty: (variantId) => {
        set({
          items: get().items.map((i) =>
            i.variantId === variantId && i.quantity > 1
              ? { ...i, quantity: i.quantity - 1 }
              : i
          ),
        });
      },

      removeItem: (variantId) => {
        set({ items: get().items.filter((i) => i.variantId !== variantId) });
      },

      clear: () => set({ items: [], discount: 0 }),

      setDiscount: (amount) => set({ discount: Math.max(0, amount) }),
    }),
    {
      name: "scarlett-cart",
      storage: createJSONStorage(() => sessionStorage),
    }
  )
);
