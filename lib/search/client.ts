"use client";

import type { PredictiveSearchDataFromHandlers } from "@shopify/hydrogen";
import {
  usePredictiveSearch as useHydrogenPredictiveSearch,
  usePredictiveSearchActions,
} from "@shopify/hydrogen/react";
import { useCallback, useState } from "react";

import type { predictiveSearchHandlers } from "@/lib/search/request";
import type { PredictiveSearchResult } from "@/lib/search/types";

type HydrogenPredictiveSearchData = PredictiveSearchDataFromHandlers<
  typeof predictiveSearchHandlers
>;

export function usePredictiveSearch() {
  const { clear, search } = usePredictiveSearchActions();
  const state = useHydrogenPredictiveSearch<HydrogenPredictiveSearchData>();
  const [activeIndex, setActiveIndex] = useState(-1);
  const results: PredictiveSearchResult | null =
    state.status !== "success"
      ? null
      : {
          collections: state.result.items.collections.map((collection) => ({
            handle: collection.handle,
            id: collection.id,
            title: collection.title,
          })),
          products: state.result.items.products.map((product) => ({
            featuredImage: product.featuredImage
              ? {
                  altText: product.featuredImage.altText ?? "",
                  height: product.featuredImage.height ?? 0,
                  url: product.featuredImage.url,
                  width: product.featuredImage.width ?? 0,
                }
              : null,
            handle: product.handle,
            id: product.id,
            price: product.priceRange.minVariantPrice,
            title: product.title,
          })),
          queries: state.result.items.queries,
        };

  const setQuery = useCallback(
    (query: string) => {
      setActiveIndex(-1);
      void search(query);
    },
    [search],
  );

  const reset = useCallback(() => {
    clear();
    setActiveIndex(-1);
  }, [clear]);

  return {
    activeIndex,
    isLoading: state.status === "loading",
    query: state.term,
    reset,
    results,
    setActiveIndex,
    setQuery,
  };
}
