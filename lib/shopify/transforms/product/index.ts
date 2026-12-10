import { flattenConnection } from "@shopify/hydrogen";

import { getExternalVideoEmbedUrl } from "@/lib/media";
import type { ExternalVideo, Image, Video } from "@/lib/media/types";
import { isUnitPriceUnit } from "@/lib/money";
import type { Money, UnitPrice } from "@/lib/money/types";
import type {
  Category,
  OptionValue,
  OptionValueSwatch,
  ProductBundleRelationships,
  ProductCard,
  ProductDetails,
  ProductOption,
  ProductVariant,
  ProductVariantComponent,
  ProductVariantReference,
  QuantityPriceBreak,
  QuantityRule,
} from "@/lib/product/types";
import type {
  ShopifyBundleComponentVariant,
  ShopifyBundleRelationships,
  ShopifyCategory,
  ShopifyImage,
  ShopifyMediaNode,
  ShopifyOption,
  ShopifyOptionValueSwatch,
  ShopifyProduct,
  ShopifyProductCard,
  ShopifyVariant,
} from "@/lib/shopify/transforms/product/types";

export function transformImage(image: ShopifyImage | null | undefined): Image | null {
  if (!image) return null;
  return {
    altText: image.altText ?? "",
    height: image.height ?? 0,
    url: image.url,
    width: image.width ?? 0,
  };
}

function extractMediaFromProduct(product: ShopifyProduct): {
  externalVideos: ExternalVideo[];
  images: Image[];
  videos: Video[];
} {
  const externalVideos: ExternalVideo[] = [];
  const images: Image[] = [];
  const videos: Video[] = [];

  for (const node of flattenConnection<ShopifyMediaNode>(product.media)) {
    if (node.__typename === "MediaImage") {
      const img = transformImage(node.image);
      if (img) images.push(img);
    } else if (node.__typename === "ExternalVideo") {
      if (getExternalVideoEmbedUrl({ embedUrl: node.embedUrl, host: node.host })) {
        externalVideos.push({
          alt: node.alt ?? "",
          embedUrl: node.embedUrl,
          host: node.host,
          id: node.id,
          originUrl: node.originUrl,
          previewImage: transformImage(node.previewImage),
        });
      }
    } else if (node.__typename === "Video") {
      const mp4Sources = node.sources.filter((s) => s.mimeType.startsWith("video/mp4"));
      const bestSource = mp4Sources.sort((a, b) => b.width - a.width)[0] ?? node.sources[0];
      if (bestSource) {
        videos.push({
          height: bestSource.height,
          previewImage: transformImage(node.previewImage),
          url: bestSource.url,
          width: bestSource.width,
        });
      }
    }
  }

  return { externalVideos, images, videos };
}

function transformCategory(category: ShopifyCategory | null | undefined): Category | null {
  if (!category) return null;
  const cappedAncestors = category.ancestors.slice(-2);
  return {
    ancestors: cappedAncestors.map((a) => ({
      ancestors: [],
      id: a.id,
      name: a.name,
    })),
    id: category.id,
    name: category.name,
  };
}

function transformVariantReference(
  variant: ShopifyBundleComponentVariant,
): ProductVariantReference {
  return {
    id: variant.id,
    image: transformImage(variant.image),
    product: {
      featuredImage: transformImage(variant.product.featuredImage),
      handle: variant.product.handle,
      id: variant.product.id,
      title: variant.product.title,
    },
    title: variant.title,
  };
}

function transformBundleComponent(component: {
  quantity: number;
  productVariant: ShopifyBundleComponentVariant;
}): ProductVariantComponent {
  return {
    quantity: component.quantity,
    variant: transformVariantReference(component.productVariant),
  };
}

export function transformBundleRelationships(
  variant: ShopifyBundleRelationships | null | undefined,
): ProductBundleRelationships {
  return {
    components: variant?.components.nodes.map(transformBundleComponent) ?? [],
    parents: variant?.groupedBy.nodes.map(transformVariantReference) ?? [],
  };
}

export function transformUnitPrice(
  unitPrice: Money | null | undefined,
  measurement:
    | {
        referenceUnit?: string | null;
        referenceValue: number;
      }
    | null
    | undefined,
): UnitPrice | undefined {
  if (!unitPrice || !measurement?.referenceUnit) return undefined;
  if (measurement.referenceValue <= 0 || !isUnitPriceUnit(measurement.referenceUnit)) {
    return undefined;
  }
  return {
    price: unitPrice,
    referenceUnit: measurement.referenceUnit,
    referenceValue: measurement.referenceValue,
  };
}

function transformQuantityRule(
  rule: { increment: number; maximum?: number | null; minimum: number } | null | undefined,
): QuantityRule | undefined {
  if (!rule) return undefined;
  const increment = Math.max(1, rule.increment);
  const minimum = Math.max(1, rule.minimum);
  const maximum =
    typeof rule.maximum === "number" && rule.maximum >= minimum ? rule.maximum : undefined;
  if (increment === 1 && minimum === 1 && maximum === undefined) return undefined;
  return { increment, maximum, minimum };
}

function transformQuantityPriceBreaks(
  breaks: Array<{ minimumQuantity: number; price: Money }> | null | undefined,
): QuantityPriceBreak[] {
  if (!breaks?.length) return [];
  const sorted = [...breaks]
    .filter((entry) => entry.minimumQuantity > 0)
    .sort((a, b) => a.minimumQuantity - b.minimumQuantity);
  const deduped: QuantityPriceBreak[] = [];
  for (const entry of sorted) {
    if (deduped.at(-1)?.minimumQuantity !== entry.minimumQuantity) {
      deduped.push({ minimumQuantity: entry.minimumQuantity, price: entry.price });
    }
  }
  return deduped;
}

export function transformVariant(variant: ShopifyVariant): ProductVariant {
  return {
    availableForSale: variant.availableForSale,
    compareAtPrice: variant.compareAtPrice ?? undefined,
    hasBundleComponents: Boolean(variant.components?.nodes.length),
    hasBundleParents: Boolean(variant.groupedBy?.nodes.length),
    id: variant.id,
    image: transformImage(variant.image),
    price: variant.price,
    productHandle: variant.product.handle,
    productTitle: variant.product.title,
    quantityPriceBreaks: transformQuantityPriceBreaks(variant.quantityPriceBreaks?.nodes),
    quantityRule: transformQuantityRule(variant.quantityRule),
    requiresComponents: variant.requiresComponents ?? false,
    requiresSellingPlan: variant.product.requiresSellingPlan,
    selectedOptions: variant.selectedOptions,
    sellingPlanAllocations: variant.sellingPlanAllocations.nodes.map((allocation) => {
      const adjustment = allocation.priceAdjustments[0];
      return {
        compareAtPrice: adjustment?.compareAtPrice ?? variant.compareAtPrice ?? variant.price,
        price: adjustment?.price ?? variant.price,
        sellingPlan: allocation.sellingPlan,
      };
    }),
    title: variant.title,
    unitPrice: transformUnitPrice(variant.unitPrice, variant.unitPriceMeasurement),
  };
}

function transformSwatch(swatch: ShopifyOptionValueSwatch): OptionValueSwatch | undefined {
  if (!swatch) return undefined;
  const result: OptionValueSwatch = {};
  if (swatch.color) result.color = swatch.color;
  if (swatch.image?.previewImage?.url) result.image = swatch.image.previewImage.url;
  if (!result.color && !result.image) return undefined;
  return result;
}

function transformOption(option: ShopifyOption): ProductOption {
  return {
    id: option.id,
    name: option.name,
    values: option.optionValues.map((value): OptionValue => {
      const firstSelectableVariant = value.firstSelectableVariant
        ? transformVariant(value.firstSelectableVariant)
        : undefined;
      return {
        firstSelectableVariant,
        id: value.name,
        image: firstSelectableVariant?.image?.url,
        name: value.name,
        swatch: transformSwatch(value.swatch),
      };
    }),
  };
}

function transformProductCard(
  product: ShopifyProductCard,
  selectedOptionValue?: string,
): ProductCard {
  const defaultVariant = product.selectedOrFirstAvailableVariant;
  const colorOption = product.options?.find(
    (option) =>
      option.name.toLowerCase().includes("colo") ||
      option.optionValues.some((value) => value.swatch?.color || value.swatch?.image),
  );
  const matchedVariant = colorOption?.optionValues.find(
    (value) => value.name.toLowerCase() === selectedOptionValue?.toLowerCase(),
  )?.firstSelectableVariant;
  const cardVariant = matchedVariant ?? defaultVariant;

  return {
    availableForSale: product.availableForSale,
    compareAtPrice: product.compareAtPriceRange.minVariantPrice,
    defaultVariantSelectedOptions: cardVariant?.selectedOptions ?? [],
    featuredImage: transformImage(matchedVariant?.image ?? product.featuredImage),
    handle: product.handle,
    id: product.id,
    isGiftCard: product.isGiftCard,
    maxPrice: product.priceRange.maxVariantPrice,
    price: product.priceRange.minVariantPrice,
    title: product.title,
    vendor: product.vendor || undefined,
  };
}

export function transformFilteredShopifyProductCard(
  product: ShopifyProductCard,
  selectedOptionValue?: string,
): ProductCard {
  return transformProductCard(product, selectedOptionValue);
}

export function transformShopifyProductCard(product: ShopifyProductCard): ProductCard {
  return transformProductCard(product);
}

function unitPriceKey(unitPrice: UnitPrice | undefined): string {
  if (!unitPrice) return "";
  return `${unitPrice.price.amount}:${unitPrice.price.currencyCode}:${unitPrice.referenceValue}:${unitPrice.referenceUnit}`;
}

function hasUniformPriceRange(product: ShopifyProduct): boolean {
  const { compareAtPriceRange, priceRange } = product;
  if (priceRange.minVariantPrice.amount !== priceRange.maxVariantPrice.amount) return false;
  if (priceRange.minVariantPrice.currencyCode !== priceRange.maxVariantPrice.currencyCode) {
    return false;
  }
  return compareAtPriceRange.minVariantPrice.amount === compareAtPriceRange.maxVariantPrice.amount;
}

function hasUniformUnitPrice(
  knownVariants: Array<ProductVariant | undefined>,
  defaultVariant: ProductVariant | undefined,
  variantsComplete: boolean,
): boolean {
  const variants = knownVariants.filter((variant): variant is ProductVariant => Boolean(variant));
  const hasAnyUnitPrice = variants.some((variant) => Boolean(variant.unitPrice));
  // Known limitation: past 250 variants, a product with no unit prices in the loaded sample stays static to avoid suspending every large product.
  if (!hasAnyUnitPrice) return true;
  if (!variantsComplete) return false;
  const baseline = unitPriceKey(defaultVariant?.unitPrice);
  return variants.every((variant) => unitPriceKey(variant.unitPrice) === baseline);
}

export function transformShopifyProductDetails(product: ShopifyProduct): ProductDetails {
  const variants = product.variants
    ? flattenConnection(product.variants).map(transformVariant)
    : undefined;
  const adjacentVariants = product.adjacentVariants.map(transformVariant);
  const options = product.options.map(transformOption);
  const defaultVariant = product.selectedOrFirstAvailableVariant
    ? transformVariant(product.selectedOrFirstAvailableVariant)
    : (variants?.find((v) => v.availableForSale) ?? variants?.[0]);
  const variantsComplete = Boolean(
    variants?.length && product.variants?.pageInfo?.hasNextPage === false,
  );
  const knownVariants = variantsComplete
    ? (variants ?? [])
    : [
        ...(variants ?? []),
        defaultVariant,
        ...adjacentVariants,
        ...options.flatMap((option) => option.values.map((value) => value.firstSelectableVariant)),
      ];
  return {
    adjacentVariants,
    allVariantsInStock:
      !product.encodedVariantExistence ||
      product.encodedVariantExistence === product.encodedVariantAvailability,
    availableForSale: product.availableForSale,
    compareAtPrice: product.compareAtPriceRange.minVariantPrice,
    defaultVariant,
    defaultVariantSelectedOptions: defaultVariant?.selectedOptions ?? [],
    defaultVariantSku: product.selectedOrFirstAvailableVariant?.sku || undefined,
    description: product.description,
    descriptionHtml: product.descriptionHtml,
    encodedVariantAvailability: product.encodedVariantAvailability ?? undefined,
    encodedVariantExistence: product.encodedVariantExistence ?? undefined,
    featuredImage: transformImage(product.featuredImage),
    handle: product.handle,
    hasUniformPricing: hasUniformPriceRange(product),
    hasUniformUnitPricing: hasUniformUnitPrice(knownVariants, defaultVariant, variantsComplete),
    id: product.id,
    isGiftCard: product.isGiftCard,
    maxPrice: product.priceRange.maxVariantPrice,
    price: product.priceRange.minVariantPrice,
    title: product.title,
    variantsCount: product.variantsCount?.count ?? variants?.length ?? 0,
    vendor: product.vendor || undefined,
    ...extractMediaFromProduct(product),
    category: transformCategory(product.category),
    compareAtPriceRange: product.compareAtPriceRange,
    currencyCode: product.priceRange.minVariantPrice.currencyCode,
    options,
    priceRange: product.priceRange,
    seo: {
      description: product.seo.description || product.description,
      title: product.seo.title || product.title,
    },
    updatedAt: product.updatedAt,
    variants,
    variantsComplete,
  };
}
