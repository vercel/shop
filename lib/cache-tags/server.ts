import { CACHE_TAGS } from "@/lib/cache-tags";
import type { ContentType, ResourceAction } from "@/lib/cache-tags/types";
import { getNumericShopifyId } from "@/lib/shopify/id/server";

interface ResourceChange {
  action: ResourceAction;
  /** Shopify Events `fields_changed` paths; absent when the source does not report changed fields. */
  fieldsChanged?: string[];
  /** The handle after the change, when the source reports one; refreshes by-handle lookups. */
  handle?: string | null;
  /** A Shopify GID. */
  id?: string | null;
}

interface MetaobjectChange {
  handle?: string | null;
  /** A Shopify GID. */
  id?: string | null;
  type?: string | null;
}

function toNumericId(id: string | null | undefined): string | null {
  return id ? getNumericShopifyId(id) : null;
}

function toFieldPaths(fieldsChanged: string[] | undefined): string[] | undefined {
  return fieldsChanged?.map((path) => path.replaceAll(/\[[^\]]*\]/g, ""));
}

// Field paths as Shopify Events reports them, with bracketed IDs removed; add a path when product cards start rendering its field.
const PRODUCT_CARD_FIELDS = new Set([
  "product.media",
  "product.options",
  "product.options.name",
  "product.options.optionValues",
  "product.options.optionValues.name",
  "product.options.optionValues.swatch.color",
  "product.options.optionValues.swatch.image",
  "product.options.position",
  "product.title",
  "product.variants",
  "product.variants.compareAtPrice",
  "product.variants.inventoryPolicy",
  "product.variants.media",
  "product.variants.position",
  "product.variants.price",
  "product.vendor",
]);

// These change a product's URL or whether listings include it at all.
const PRODUCT_LISTING_FIELDS = new Set(["product.handle", "product.status"]);

// A collection's URL changes with its handle.
const COLLECTION_LISTING_FIELDS = new Set(["collection.handle"]);

export function getProductChangeTags({
  action,
  fieldsChanged,
  handle,
  id,
}: ResourceChange): string[] {
  const fields = toFieldPaths(fieldsChanged);
  const isListingChange =
    action !== "update" || Boolean(fields?.some((field) => PRODUCT_LISTING_FIELDS.has(field)));
  const isCardChange =
    !fields || isListingChange || fields.some((field) => PRODUCT_CARD_FIELDS.has(field));
  const refreshesRecommendations = !fields || isListingChange;
  const numericId = toNumericId(id);
  return [
    ...(isListingChange ? [CACHE_TAGS.productsIndex] : []),
    ...(handle ? [CACHE_TAGS.productHandle(handle)] : []),
    ...(numericId ? [CACHE_TAGS.product(numericId)] : []),
    ...(numericId && isCardChange ? [CACHE_TAGS.productCard(numericId)] : []),
    ...(numericId && refreshesRecommendations ? [CACHE_TAGS.recommendations(numericId)] : []),
  ];
}

export function getCollectionChangeTags({
  action,
  fieldsChanged,
  handle,
  id,
}: ResourceChange): string[] {
  const fields = toFieldPaths(fieldsChanged);
  const isListingChange =
    action !== "update" || Boolean(fields?.some((field) => COLLECTION_LISTING_FIELDS.has(field)));
  const numericId = toNumericId(id);
  return [
    ...(isListingChange ? [CACHE_TAGS.collectionsIndex] : []),
    ...(handle ? [CACHE_TAGS.collectionHandle(handle)] : []),
    ...(numericId ? [CACHE_TAGS.collection(numericId)] : []),
  ];
}

// Metaobjects are low-cardinality, so the broad tag refreshes aggregate reads without per-type index tags.
export function getMetaobjectChangeTags({ handle, id, type }: MetaobjectChange): string[] {
  const numericId = toNumericId(id);
  return [
    CACHE_TAGS.metaobjects,
    ...(handle && type ? [CACHE_TAGS.metaobjectHandle(type, handle)] : []),
    ...(numericId ? [CACHE_TAGS.metaobject(numericId)] : []),
  ];
}

// Every content read, sitemaps included, carries its type's tag; article URLs include the blog handle, so blogs refresh articles too.
export function getContentChangeTags(type: ContentType): string[] {
  if (type === "blog") return [CACHE_TAGS.articles, CACHE_TAGS.blogs];
  if (type === "article") return [CACHE_TAGS.articles];
  return [CACHE_TAGS.pages];
}
