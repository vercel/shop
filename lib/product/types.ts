import type { ProductInput } from "@shopify/hydrogen";

import type { ExternalVideo, Image, Video } from "@/lib/media/types";
import type { Money, UnitPrice } from "@/lib/money/types";
import type { PageInfo } from "@/lib/pagination/types";
import type { SEO } from "@/lib/seo/types";

export type SelectedOptions = Record<string, string>;

export type ProductFormVariant = Pick<
  ProductVariant,
  | "availableForSale"
  | "compareAtPrice"
  | "id"
  | "image"
  | "price"
  | "quantityPriceBreaks"
  | "quantityRule"
  | "requiresSellingPlan"
  | "selectedOptions"
  | "sellingPlanAllocations"
  | "title"
  | "unitPrice"
> & {
  product: { handle: string; title: string };
  requiresBundleConfiguration: boolean;
};

// The store only forwards `swatch` per value, so the variant thumbnail rides along with it.
export interface ProductFormSwatch extends OptionValueSwatch {
  variantImage?: string;
}

export type ProductFormInput = ProductInput<ProductFormVariant> & {
  options: Array<{
    name: string;
    optionValues: Array<{
      firstSelectableVariant: ProductFormVariant | null;
      name: string;
      swatch?: ProductFormSwatch;
    }>;
  }>;
};

interface OptionValueState {
  available: boolean;
  crossProduct: boolean;
  exists: boolean;
  href: string;
  image?: string;
  name: string;
  selected: boolean;
  swatch?: OptionValueSwatch;
}

export interface OptionGroupState {
  name: string;
  values: OptionValueState[];
}

export interface ProductCard {
  availableForSale: boolean;
  compareAtPrice?: Money;
  defaultVariantSelectedOptions?: SelectedOption[];
  featuredImage: Image | null;
  handle: string;
  id: string;
  isGiftCard: boolean;
  maxPrice: Money;
  price: Money;
  title: string;
  vendor?: string;
}

export interface QuickShopProduct {
  availableForSale: boolean;
  form: ProductFormInput;
  hasOptions: boolean;
  image: string | null;
  title: string;
}

export interface RecentlyViewedProduct {
  featuredImage: Image | null;
  handle: string;
  id: string;
  price: Money;
  title: string;
}

export interface ProductPage {
  pageInfo: PageInfo;
  products: ProductCard[];
}

export interface ProductDetails extends ProductCard {
  /** Sparse variant cache around the default variant; feeds Hydrogen's product form store. */
  adjacentVariants: ProductVariant[];
  allVariantsInStock: boolean;
  category?: Category | null;
  compareAtPriceRange?: {
    maxVariantPrice: Money;
    minVariantPrice: Money;
  };
  currencyCode: string;
  defaultVariant?: ProductVariant;
  defaultVariantSku?: string;
  description: string;
  descriptionHtml: string;
  encodedVariantAvailability?: string;
  encodedVariantExistence?: string;
  externalVideos: ExternalVideo[];
  hasUniformPricing: boolean;
  hasUniformUnitPricing: boolean;
  images: Image[];
  options: ProductOption[];
  priceRange: {
    maxVariantPrice: Money;
    minVariantPrice: Money;
  };
  seo: SEO;
  updatedAt: string;
  /** At most the first 250; `variantsComplete` says whether that is every variant. */
  variants?: ProductVariant[];
  variantsComplete: boolean;
  variantsCount: number;
  videos: Video[];
}

export interface ProductVariant {
  availableForSale: boolean;
  compareAtPrice?: Money;
  /** The variant is a fixed bundle; `ProductBundleRelationships` lists its components. */
  hasBundleComponents: boolean;
  /** The variant is a component of fixed bundles; `ProductBundleRelationships` lists them. */
  hasBundleParents: boolean;
  id: string;
  image: Image | null;
  price: Money;
  /** Differs from the page's handle for combined-listing option values. */
  productHandle: string;
  productTitle: string;
  quantityPriceBreaks: QuantityPriceBreak[];
  quantityRule?: QuantityRule;
  requiresComponents: boolean;
  requiresSellingPlan: boolean;
  selectedOptions: SelectedOption[];
  // Only the first 100 allocations are loaded.
  sellingPlanAllocations: SellingPlanAllocation[];
  title: string;
  unitPrice?: UnitPrice;
}

export interface QuantityPriceBreak {
  minimumQuantity: number;
  price: Money;
}

export interface QuantityRule {
  increment: number;
  maximum?: number;
  minimum: number;
}

export interface SellingPlanAllocation {
  compareAtPrice: Money;
  price: Money;
  sellingPlan: {
    description?: string | null;
    id: string;
    name: string;
    recurringDeliveries: boolean;
  };
}

export interface ProductBundleRelationships {
  components: ProductVariantComponent[];
  parents: ProductVariantReference[];
}

export interface ProductVariantComponent {
  quantity: number;
  variant: ProductVariantReference;
}

export interface ProductVariantReference {
  id: string;
  image: Image | null;
  product: {
    featuredImage: Image | null;
    handle: string;
    id: string;
    title: string;
  };
  title: string;
}

export interface ProductOption {
  id: string;
  name: string;
  values: OptionValue[];
}

export interface OptionValueSwatch {
  color?: string;
  image?: string;
}

export interface OptionValue {
  firstSelectableVariant?: ProductVariant;
  id: string;
  image?: string;
  name: string;
  swatch?: OptionValueSwatch;
}

export interface SelectedOption {
  name: string;
  value: string;
}

export interface Category {
  ancestors: Category[];
  id: string;
  name: string;
}
