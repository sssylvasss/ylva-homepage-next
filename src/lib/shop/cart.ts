"use client";

import { useSyncExternalStore } from "react";
import { MAX_CART_LINES, MAX_QUANTITY } from "./config";

// The cart lives in localStorage and holds only variant ids and quantities.
// Names and prices are always read from Contentful, and checkout prices them again
// on the server.

export interface CartItem {
  variantId: string;
  quantity: number;
}

const STORAGE_KEY = "ylva-shop-cart-v1";
const EMPTY: CartItem[] = [];
const listeners = new Set<() => void>();
let cache: { raw: string | null; items: CartItem[] } = { raw: null, items: EMPTY };

function read(): CartItem[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return EMPTY; // storage blocked
  }
  if (raw === cache.raw) return cache.items;
  let items: CartItem[] = EMPTY;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      items = parsed
        .filter(
          (i): i is CartItem =>
            typeof i?.variantId === "string" && Number.isInteger(i?.quantity) && i.quantity > 0
        )
        .map((i) => ({ variantId: i.variantId, quantity: Math.min(i.quantity, MAX_QUANTITY) }))
        .slice(0, MAX_CART_LINES);
    }
  } catch {
    // Broken JSON: start with an empty cart
  }
  cache = { raw, items };
  return items;
}

function write(items: CartItem[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Storage full or blocked; the cart just won't persist
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keeps tabs in step
  const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCart(): CartItem[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0);

export function addToCart(variantId: string, quantity = 1) {
  const items = read();
  const existing = items.find((i) => i.variantId === variantId);
  if (existing) {
    write(
      items.map((i) =>
        i.variantId === variantId ? { ...i, quantity: Math.min(i.quantity + quantity, MAX_QUANTITY) } : i
      )
    );
  } else if (items.length < MAX_CART_LINES) {
    write([...items, { variantId, quantity: Math.min(quantity, MAX_QUANTITY) }]);
  }
}

export function setQuantity(variantId: string, quantity: number) {
  const items = read();
  write(
    quantity <= 0
      ? items.filter((i) => i.variantId !== variantId)
      : items.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(quantity, MAX_QUANTITY) } : i))
  );
}

export function removeFromCart(variantIds: string[]) {
  write(read().filter((i) => !variantIds.includes(i.variantId)));
}

export function clearCart() {
  write([]);
}
