"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export interface CartItem {
  id: string; // product.id or `${product.id}-${variant.id}`
  productId: string;
  variantId?: string;
  productName: string;
  productSlug: string;
  imageUrl: string;
  priceKobo: number;
  variantTitle?: string;
  variantColor?: string;
  variantSize?: string;
  quantity: number;
  availableStock: number;
}

interface CartContextType {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, delta: number) => void;
  clearCart: () => void;
  totalCount: number;
  subtotalKobo: number;
  subtotalNaira: string;
  isLoaded: boolean;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({
  children,
  storeSlug,
}: {
  children: React.ReactNode;
  storeSlug: string;
}) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const cleanSlug = (storeSlug || "").toLowerCase().trim();
  const storageKey = `ondar_cart_${cleanSlug}`;

  // Load cart from localStorage on client mount
  useEffect(() => {
    try {
      let saved = localStorage.getItem(storageKey);
      if (!saved && cleanSlug !== storeSlug) {
        saved = localStorage.getItem(`ondar_cart_${storeSlug}`);
      }
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setItems(
            parsed.map((it) => ({
              ...it,
              priceKobo: Math.max(0, Math.round(Number(it.priceKobo || 0))),
              quantity: Math.max(1, Number(it.quantity) || 1),
            }))
          );
        }
      }
    } catch {
      // Ignore
    } finally {
      setIsLoaded(true);
    }
  }, [storageKey, cleanSlug, storeSlug]);

  // Save cart to localStorage
  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(items));
      } catch {
        // Ignore
      }
    }
  }, [items, isLoaded, storageKey]);

  const addItem = (newItem: Omit<CartItem, "quantity">, qty = 1) => {
    const safeQty = Math.max(1, Number(qty) || 1);
    const safePriceKobo = Math.max(0, Math.round(Number(newItem.priceKobo || 0)));
    const derivedVariantId =
      newItem.variantId ||
      (newItem.id !== newItem.productId && newItem.id.startsWith(`${newItem.productId}-`)
        ? newItem.id.slice(newItem.productId.length + 1)
        : undefined);
    const normalizedItem = {
      ...newItem,
      variantId: derivedVariantId,
      priceKobo: safePriceKobo,
    };

    setItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.id === newItem.id);
      const maxStock = Math.max(1, Number(newItem.availableStock || 99));
      if (existingIndex > -1) {
        const next = [...prev];
        const nextQty = Math.min(maxStock, next[existingIndex].quantity + safeQty);
        next[existingIndex] = {
          ...next[existingIndex],
          quantity: nextQty,
        };
        return next;
      }
      return [...prev, { ...normalizedItem, quantity: Math.min(maxStock, safeQty) }];
    });
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const updateQuantity = (id: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.id === id) {
            const maxStock = Math.max(1, Number(item.availableStock || 99));
            const newQty = Math.min(maxStock, item.quantity + delta);
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalCount = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const subtotalKobo = items.reduce(
    (sum, item) => sum + (Number(item.priceKobo) || 0) * (Number(item.quantity) || 1),
    0
  );
  const subtotalNaira = (subtotalKobo / 100).toLocaleString("en-NG");

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        totalCount,
        subtotalKobo,
        subtotalNaira,
        isLoaded,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    // Return safe fallback so components can render gracefully
    return {
      items: [],
      addItem: () => {},
      removeItem: () => {},
      updateQuantity: () => {},
      clearCart: () => {},
      totalCount: 0,
      subtotalKobo: 0,
      subtotalNaira: "0",
      isLoaded: false,
    };
  }
  return context;
}
