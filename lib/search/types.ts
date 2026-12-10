import type { Image } from "@/lib/media/types";
import type { Money } from "@/lib/money/types";

export interface PredictiveSearchCollection {
  handle: string;
  id: string;
  title: string;
}

export interface PredictiveSearchProduct {
  featuredImage: Image | null;
  handle: string;
  id: string;
  price: Money;
  title: string;
}

export interface SearchSuggestion {
  styledText: string;
  text: string;
}

export interface PredictiveSearchResult {
  collections: PredictiveSearchCollection[];
  products: PredictiveSearchProduct[];
  queries: SearchSuggestion[];
}
