"use client";

import { createProductComponents } from "@shopify/hydrogen/react";
import { useState } from "react";

import type { ProductFormInput, RecentlyViewedProduct } from "./types";

export const { ProductProvider, useProduct, useProductForm } =
  createProductComponents<ProductFormInput>();

const RECENTLY_VIEWED_KEY = "template-recently-viewed-v1";
const RECENTLY_VIEWED_LIMIT = 4;

function readRecentlyViewedProducts(): RecentlyViewedProduct[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) ?? "null");
    return Array.isArray(stored)
      ? (stored as RecentlyViewedProduct[]).slice(0, RECENTLY_VIEWED_LIMIT)
      : [];
  } catch {
    return [];
  }
}

export function clearRecentlyViewedProducts(): void {
  try {
    localStorage.removeItem(RECENTLY_VIEWED_KEY);
  } catch {
    /* The overlay still works without browser storage. */
  }
}

export function recordRecentlyViewedProduct(product: RecentlyViewedProduct): void {
  try {
    const previous = readRecentlyViewedProducts().filter((item) => item.handle !== product.handle);
    localStorage.setItem(
      RECENTLY_VIEWED_KEY,
      JSON.stringify([product, ...previous].slice(0, RECENTLY_VIEWED_LIMIT)),
    );
  } catch {
    /* The overlay still works without browser storage. */
  }
}

// Re-read on each open: the overlay outlives navigation, so a product page may have recorded a view since last time.
export function useRecentlyViewedProducts(open: boolean): {
  clear: () => void;
  products: RecentlyViewedProduct[];
} {
  const [state, setState] = useState({ open: false, products: [] as RecentlyViewedProduct[] });
  if (state.open !== open) {
    setState({ open, products: open ? readRecentlyViewedProducts() : [] });
  }
  const clear = () => {
    clearRecentlyViewedProducts();
    setState({ open, products: [] });
  };
  return { clear, products: state.products };
}
