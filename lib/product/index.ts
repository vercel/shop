import { buildProductSelectionSearchParams, getSelectedProductOptions } from "@shopify/hydrogen";

import type { Image } from "@/lib/media/types";
import type {
  OptionValueSwatch,
  ProductDetails,
  ProductOption,
  ProductVariant,
  QuantityPriceBreak,
  SelectedOption,
} from "@/lib/product/types";

import type {
  OptionGroupState,
  ProductFormInput,
  ProductFormVariant,
  SelectedOptions,
} from "./types";

// URLs carry lowercased option names and values; canonicalize both against the product before Shopify sees them.
export function parseSelectedOptions(
  options: ProductOption[],
  searchParams: Record<string, string | string[] | undefined>,
): SelectedOptions {
  const params = new URLSearchParams();
  for (const [key, raw] of Object.entries(searchParams)) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value !== undefined) params.set(key, value);
  }
  const optionsByLowerName = new Map(options.map((option) => [option.name.toLowerCase(), option]));
  const selected: SelectedOptions = {};
  for (const { name, value } of getSelectedProductOptions({ searchParams: params })) {
    const option = optionsByLowerName.get(name.toLowerCase());
    if (!option) continue;
    const match = option.values.find((v) => v.name.toLowerCase() === value.toLowerCase());
    selected[option.name] = match?.name ?? value;
  }
  return selected;
}

export function toStaticOptionGroups(product: ProductDetails): OptionGroupState[] {
  return product.options.map((option) => ({
    name: option.name,
    values: option.values.map((value) => ({
      available: true,
      crossProduct: false,
      exists: true,
      href: buildProductUrl(product.handle, [{ name: option.name, value: value.name }]),
      image: value.image,
      name: value.name,
      selected: false,
      swatch: value.swatch,
    })),
  }));
}

export function getProductPurchaseOptions(
  variant: Pick<ProductVariant, "requiresSellingPlan" | "sellingPlanAllocations"> | undefined,
  purchaseOption = "",
) {
  const plans =
    variant?.sellingPlanAllocations.filter(
      (allocation) => allocation.sellingPlan.recurringDeliveries,
    ) ?? [];
  const selectedPlan =
    plans.find((allocation) => allocation.sellingPlan.id === purchaseOption) ??
    (variant?.requiresSellingPlan ? plans[0] : undefined);
  return { plans, selectedPlan };
}

const DEFAULT_MAX_QUANTITY = 99;

export interface QuantityConstraints {
  hasCustomRules: boolean;
  increment: number;
  max: number;
  maximum?: number;
  min: number;
}

export function getQuantityConstraints(
  variant: Pick<ProductVariant, "quantityPriceBreaks" | "quantityRule"> | undefined,
): QuantityConstraints {
  const rule = variant?.quantityRule;
  const increment = Math.max(1, rule?.increment ?? 1);
  const min = Math.max(1, rule?.minimum ?? 1);
  const maximum =
    typeof rule?.maximum === "number" && rule.maximum >= min ? rule.maximum : undefined;
  const highestBreak = variant?.quantityPriceBreaks.at(-1)?.minimumQuantity ?? 0;
  const fallbackMax = Math.max(
    DEFAULT_MAX_QUANTITY,
    highestBreak * 2,
    min + increment * (DEFAULT_MAX_QUANTITY - 1),
  );
  const max = maximum ?? fallbackMax;
  return {
    hasCustomRules: increment > 1 || min > 1 || maximum !== undefined,
    increment,
    max,
    maximum,
    min,
  };
}

export function clampQuantityToRule(quantity: number, constraints: QuantityConstraints): number {
  const { increment, max, min } = constraints;
  const clamped = Math.min(max, Math.max(min, quantity));
  const steps = Math.round((clamped - min) / increment);
  const aligned = min + steps * increment;
  if (aligned > max) return Math.max(min, aligned - increment);
  return Math.max(min, aligned);
}

export function getVolumePricingTiers(
  variant: Pick<ProductVariant, "price" | "quantityPriceBreaks" | "quantityRule"> | undefined,
): QuantityPriceBreak[] {
  if (!variant || variant.quantityPriceBreaks.length === 0) return [];
  const { min } = getQuantityConstraints(variant);
  const firstBreak = variant.quantityPriceBreaks[0];
  if (!firstBreak || firstBreak.minimumQuantity <= min) {
    return variant.quantityPriceBreaks;
  }
  return [{ minimumQuantity: min, price: variant.price }, ...variant.quantityPriceBreaks];
}

export function getActiveVolumeTierIndex(tiers: QuantityPriceBreak[], quantity: number): number {
  let active = -1;
  for (let i = 0; i < tiers.length; i += 1) {
    if (quantity >= tiers[i].minimumQuantity) active = i;
  }
  return active;
}

// Customized bundle parents have no fixed components, so they cannot be added without a bundle builder.
export function requiresBundleConfiguration(
  variant: Pick<ProductVariant, "hasBundleComponents" | "requiresComponents">,
): boolean {
  return variant.requiresComponents && !variant.hasBundleComponents;
}

// Only the bundle gating boolean crosses the client boundary.
function toProductFormVariant(variant: ProductVariant): ProductFormVariant {
  return {
    availableForSale: variant.availableForSale,
    compareAtPrice: variant.compareAtPrice,
    id: variant.id,
    image: variant.image,
    price: variant.price,
    product: { handle: variant.productHandle, title: variant.productTitle },
    quantityPriceBreaks: variant.quantityPriceBreaks,
    quantityRule: variant.quantityRule,
    requiresBundleConfiguration: requiresBundleConfiguration(variant),
    requiresSellingPlan: variant.requiresSellingPlan,
    selectedOptions: variant.selectedOptions,
    sellingPlanAllocations: variant.sellingPlanAllocations,
    title: variant.title,
    unitPrice: variant.unitPrice,
  };
}

// The store seeds its selection from selectedOrFirstAvailableVariant, so the URL-resolved variant goes there.
export function toProductFormInput(
  product: ProductDetails,
  selectedVariant: ProductVariant | undefined,
): ProductFormInput {
  return {
    adjacentVariants: product.adjacentVariants.map(toProductFormVariant),
    encodedVariantAvailability: product.encodedVariantAvailability ?? null,
    encodedVariantExistence: product.encodedVariantExistence ?? null,
    handle: product.handle,
    id: product.id,
    options: product.options.map((option) => ({
      name: option.name,
      optionValues: option.values.map((value) => ({
        firstSelectableVariant: value.firstSelectableVariant
          ? toProductFormVariant(value.firstSelectableVariant)
          : null,
        name: value.name,
        swatch:
          value.swatch || value.image ? { ...value.swatch, variantImage: value.image } : undefined,
      })),
    })),
    priceRange: product.priceRange,
    selectedOrFirstAvailableVariant: selectedVariant ? toProductFormVariant(selectedVariant) : null,
    title: product.title,
    vendor: product.vendor ?? null,
  };
}

// Combined-listing option values load another product's variant, which this product's variant query never returns.
function findVariant(
  product: ProductDetails,
  variants: Array<ProductVariant | undefined>,
  selectedOptions: SelectedOptions,
): ProductVariant | undefined {
  const optionCount = Object.keys(selectedOptions).length;
  return variants.find(
    (variant) =>
      variant?.productHandle === product.handle &&
      variant.selectedOptions.length === optionCount &&
      variant.selectedOptions.every((option) => selectedOptions[option.name] === option.value),
  );
}

export function findLoadedVariant(
  product: ProductDetails,
  selectedOptions: SelectedOptions,
): ProductVariant | undefined {
  return findVariant(
    product,
    [
      product.defaultVariant,
      ...product.adjacentVariants,
      ...product.options.flatMap((option) =>
        option.values.map((value) => value.firstSelectableVariant),
      ),
    ],
    selectedOptions,
  );
}

// Only a complete variant list answers; a missing combination returns nothing.
export function findListedVariant(
  product: ProductDetails,
  selectedOptions: SelectedOptions,
): ProductVariant | undefined {
  if (!product.variantsComplete || !product.variants) return undefined;
  return findVariant(product, product.variants, selectedOptions);
}

export function defaultSelectedOptions(product: ProductDetails): SelectedOptions {
  const selected: SelectedOptions = {};
  for (const option of product.defaultVariant?.selectedOptions ??
    product.defaultVariantSelectedOptions ??
    []) {
    selected[option.name] = option.value;
  }
  return selected;
}

export function toSelectedOptionList(selectedOptions: SelectedOptions): SelectedOption[] {
  return Object.entries(selectedOptions).map(([name, value]) => ({ name, value }));
}

export function buildProductUrl(
  handle: string,
  selectedOptions: readonly SelectedOption[],
  base?: URLSearchParams,
): string {
  const searchParams = buildProductSelectionSearchParams({
    base,
    optionNames: base ? [...base.keys()].filter((key) => isOptionParam(key, selectedOptions)) : [],
    selectedOptions,
  });
  return searchParams.size > 0 ? `/products/${handle}?${searchParams}` : `/products/${handle}`;
}

// Inbound URLs may carry lowercased option names; strip them case-insensitively so they don't linger next to the new selection.
function isOptionParam(key: string, selectedOptions: readonly SelectedOption[]): boolean {
  const lower = key.toLowerCase();
  return selectedOptions.some((option) => option.name.toLowerCase() === lower);
}

export function isColorOption(option: {
  name: string;
  values: ReadonlyArray<{ swatch?: OptionValueSwatch }>;
}): boolean {
  return (
    option.values.some((value) => value.swatch?.color || value.swatch?.image) ||
    option.name.toLowerCase().includes("color")
  );
}

// Shopify returns a zero-amount compare-at for undiscounted products; only a real markdown counts.
export function isMarkedDown(
  amount: string,
  compareAtAmount: string | undefined,
): compareAtAmount is string {
  return compareAtAmount !== undefined && Number(compareAtAmount) > Number(amount);
}

// A markdown under 0.5% rounds to 0, which would render a "0% OFF" badge.
export function getDiscountPercent(
  amount: string,
  compareAtAmount: string | undefined,
): number | null {
  if (!isMarkedDown(amount, compareAtAmount)) return null;
  const compareAt = Number(compareAtAmount);
  const percent = Math.round(((compareAt - Number(amount)) / compareAt) * 100);
  return percent >= 1 ? percent : null;
}

function findColorOption(options: ProductOption[]): ProductOption | undefined {
  return options.find(isColorOption);
}

// Only color partitions the gallery; other option axes share imagery.
export function hasColorImagePartitioning(options: ProductOption[]): boolean {
  const color = findColorOption(options);
  if (!color || color.values.length <= 1) return false;
  return color.values.filter((value) => value.image).length > 1;
}

export function getSharedImages(images: Image[], options: ProductOption[]): Image[] {
  const color = findColorOption(options);
  if (!color) return images;
  const colorUrls = new Set(
    color.values.map((value) => value.image).filter((url): url is string => Boolean(url)),
  );
  if (colorUrls.size === 0) return images;
  const shared = images.filter((image) => !colorUrls.has(image.url));
  return shared.length > 0 ? shared : images;
}

export function getSelectedColor(
  product: ProductDetails,
  selectedOptions: SelectedOptions,
): { image: Image; option: SelectedOption } | undefined {
  const color = findColorOption(product.options);
  if (!color) return undefined;
  const value = color.values.find((v) => v.name === selectedOptions[color.name]);
  if (!value?.image) return undefined;
  return {
    image: product.images.find((image) => image.url === value.image) ?? {
      altText: product.title,
      height: 0,
      url: value.image,
      width: 0,
    },
    option: { name: color.name, value: value.name },
  };
}

export function getSelectedColorImage(
  product: ProductDetails,
  selectedOptions: SelectedOptions,
): Image | undefined {
  return getSelectedColor(product, selectedOptions)?.image;
}
