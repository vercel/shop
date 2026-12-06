import { flattenConnection, gql, parseSortByValue } from "@shopify/hydrogen";
import type { ProductFilter, StorefrontApi } from "@shopify/hydrogen";
import type {
  ProductCollectionSortKeys,
  ProductRecommendationIntent,
  SearchSortKeys,
} from "@shopify/hydrogen/storefront-api-types";

import { shopConfig } from "@/lib/config";
import type { CommerceLocale } from "@/lib/config/types";
import type {
  ProductBundleRelationships,
  ProductCard,
  ProductDetails,
  ProductPage,
  ProductVariant,
  SelectedOption,
} from "@/lib/product/types";
import { assertStorefrontOk } from "@/lib/shopify/errors/server";
import { BUNDLE_RELATIONSHIPS_FRAGMENT } from "@/lib/shopify/fragments/bundle";
import { FILTER_FRAGMENT } from "@/lib/shopify/fragments/filters";
import {
  FILTERABLE_PRODUCT_CARD_FRAGMENT,
  PRODUCT_CARD_FRAGMENT,
  PRODUCT_FRAGMENT,
  PRODUCT_WITH_VARIANTS_FRAGMENT,
} from "@/lib/shopify/fragments/product";
import {
  PRODUCT_VARIANT_FRAGMENT,
  PURCHASABLE_PRODUCT_VARIANT_FRAGMENT,
} from "@/lib/shopify/fragments/variant";
import { sanitizeShopifyHtml } from "@/lib/shopify/html/server";
import { decodeShopifyId } from "@/lib/shopify/id/server";
import type {
  CollectionProductsParams,
  CollectionProductsResult,
  ProductOptionValues,
  ProductVariantSelection,
  SearchFacetsParams,
  SearchFacetsResult,
  SearchIndexProductsParams,
} from "@/lib/shopify/operations/products/types";
import { storefront } from "@/lib/shopify/storefront/server";
import {
  getSelectedColorFilterLabel,
  transformShopifyFilters,
} from "@/lib/shopify/transforms/filters";
import {
  transformBundleRelationships,
  transformFilteredShopifyProductCard,
  transformShopifyProductCard,
  transformShopifyProductDetails,
  transformVariant,
} from "@/lib/shopify/transforms/product";

type StorefrontProductFilter = NonNullable<
  NonNullable<StorefrontApi.VariablesOf<typeof COLLECTION_PRODUCTS_QUERY>["filters"]>[number]
>;

// Hydrogen's ProductFilter folds the taxonomy namespace into `key`; the Storefront schema wants them apart.
function toStorefrontFilters(filters: ProductFilter[]): StorefrontProductFilter[] | undefined {
  if (filters.length === 0) return undefined;
  return filters.map((filter) => {
    if (!filter.taxonomyMetafield) return filter as StorefrontProductFilter;
    const [namespace, ...key] = filter.taxonomyMetafield.key.split(".");
    return {
      taxonomyMetafield: { key: key.join("."), namespace, value: filter.taxonomyMetafield.value },
    };
  });
}

const GET_PRODUCT_BY_HANDLE_QUERY = gql(
  `#graphql
  query getProductByHandle($handle: String!, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      ...ProductFields
      # 250 is the Storefront API's page-size maximum; variantsComplete reports a longer list.
      variants(first: 250) {
        pageInfo {
          hasNextPage
        }
        edges {
          node {
            ...ProductVariantFields
          }
        }
      }
    }
  }
`,
  [PRODUCT_FRAGMENT],
);

const GET_PRODUCT_BY_HANDLE_WITH_BUNDLES_QUERY = gql(
  `#graphql
  query getProductByHandleWithBundles($handle: String!, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      ...ProductWithVariantsFields
      # Sparse variants resolve client-side, so they need the bundle gate too.
      adjacentVariants {
        ...BundleSignalFields
      }
      options {
        optionValues {
          firstSelectableVariant {
            ...BundleSignalFields
          }
        }
      }
    }
  }
`,
  [PRODUCT_WITH_VARIANTS_FRAGMENT],
);

export async function fetchProduct({
  handle,
  locale = shopConfig.localization,
}: {
  handle: string;
  locale?: CommerceLocale;
}): Promise<ProductDetails | undefined> {
  const response = shopConfig.pdp.bundles.isEnabled
    ? await storefront.request(GET_PRODUCT_BY_HANDLE_WITH_BUNDLES_QUERY, {
        locale,
        variables: { handle },
      })
    : await storefront.request(GET_PRODUCT_BY_HANDLE_QUERY, { locale, variables: { handle } });
  assertStorefrontOk(response, "getProductByHandle");
  const { data } = response;

  if (!data.product) return undefined;
  const product = transformShopifyProductDetails(data.product);
  return {
    ...product,
    descriptionHtml: sanitizeShopifyHtml(data.product.descriptionHtml),
    // Partial errors can drop variants, so that list never counts as complete.
    variantsComplete: product.variantsComplete && !response.errors?.length,
  };
}

const GET_BUNDLE_RELATIONSHIPS_QUERY = gql(
  `#graphql
  query getBundleRelationships($id: ID!, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    node(id: $id) {
      __typename
      ... on ProductVariant {
        ...BundleRelationshipFields
      }
    }
  }
`,
  [BUNDLE_RELATIONSHIPS_FRAGMENT],
);

export async function fetchBundleRelationships({
  locale = shopConfig.localization,
  variantId,
}: {
  locale?: CommerceLocale;
  variantId: string;
}): Promise<ProductBundleRelationships> {
  const response = await storefront.request(GET_BUNDLE_RELATIONSHIPS_QUERY, {
    locale,
    variables: { id: variantId },
  });
  assertStorefrontOk(response, "getBundleRelationships");
  const { node } = response.data;
  return transformBundleRelationships(node?.__typename === "ProductVariant" ? node : null);
}

const GET_PRODUCT_VARIANT_QUERY = gql(
  `#graphql
  query getProductVariant($handle: String!, $selectedOptions: [SelectedOptionInput!]!, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      selectedOrFirstAvailableVariant(selectedOptions: $selectedOptions, ignoreUnknownOptions: true, caseInsensitiveMatch: true) {
        ...ProductVariantFields
      }
    }
  }
`,
  [PRODUCT_VARIANT_FRAGMENT],
);

const GET_PRODUCT_VARIANT_WITH_BUNDLES_QUERY = gql(
  `#graphql
  query getProductVariantWithBundles($handle: String!, $selectedOptions: [SelectedOptionInput!]!, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      selectedOrFirstAvailableVariant(selectedOptions: $selectedOptions, ignoreUnknownOptions: true, caseInsensitiveMatch: true) {
        ...PurchasableProductVariantFields
      }
    }
  }
`,
  [PURCHASABLE_PRODUCT_VARIANT_FRAGMENT],
);

// Empty selections intentionally resolve Shopify's first available variant.
export async function fetchProductVariant({
  handle,
  locale = shopConfig.localization,
  selectedOptions,
}: {
  handle: string;
  locale?: CommerceLocale;
  selectedOptions: SelectedOption[];
}): Promise<ProductVariant | undefined> {
  const response = shopConfig.pdp.bundles.isEnabled
    ? await storefront.request(GET_PRODUCT_VARIANT_WITH_BUNDLES_QUERY, {
        locale,
        variables: { handle, selectedOptions },
      })
    : await storefront.request(GET_PRODUCT_VARIANT_QUERY, {
        locale,
        variables: { handle, selectedOptions },
      });
  assertStorefrontOk(response, "getProductVariant");
  const { data } = response;

  const variant = data.product?.selectedOrFirstAvailableVariant;
  return variant ? transformVariant(variant) : undefined;
}

const GET_PRODUCT_VARIANT_BY_SELECTED_OPTIONS_QUERY = gql(
  `#graphql
  query getProductVariantBySelectedOptions($handle: String!, $selectedOptions: [SelectedOptionInput!]!, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      options {
        name
        optionValues {
          name
        }
      }
      variantBySelectedOptions(selectedOptions: $selectedOptions, caseInsensitiveMatch: true) {
        ...PurchasableProductVariantFields
      }
    }
  }
`,
  [PURCHASABLE_PRODUCT_VARIANT_FRAGMENT],
);

// Exact match: unlike fetchProductVariant, a combination the product does not have returns no variant.
export async function fetchProductVariantBySelectedOptions({
  handle,
  locale = shopConfig.localization,
  selectedOptions,
}: {
  handle: string;
  locale?: CommerceLocale;
  selectedOptions: SelectedOption[];
}): Promise<ProductVariantSelection | undefined> {
  const response = await storefront.request(GET_PRODUCT_VARIANT_BY_SELECTED_OPTIONS_QUERY, {
    locale,
    variables: { handle, selectedOptions },
  });
  assertStorefrontOk(response, "getProductVariantBySelectedOptions");
  const { product } = response.data;
  if (!product) return undefined;

  return {
    options: product.options.map((option) => ({
      name: option.name,
      values: option.optionValues.map((value) => value.name),
    })),
    variant: product.variantBySelectedOptions
      ? transformVariant(product.variantBySelectedOptions)
      : undefined,
  };
}

const GET_PRODUCT_WITH_VARIANTS_QUERY = gql(
  `#graphql
  query getProductWithVariants($handle: String!, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      ...ProductWithVariantsFields
    }
  }
`,
  [PRODUCT_WITH_VARIANTS_FRAGMENT],
);

export async function fetchProductWithVariants({
  handle,
  locale = shopConfig.localization,
}: {
  handle: string;
  locale?: CommerceLocale;
}): Promise<ProductDetails | undefined> {
  const response = await storefront.request(GET_PRODUCT_WITH_VARIANTS_QUERY, {
    locale,
    variables: { handle },
  });
  assertStorefrontOk(response, "getProductWithVariants");
  const { data } = response;

  if (!data.product) {
    if (response.errors?.length) throw new Error("Shopify getProductWithVariants returned errors.");
    return undefined;
  }
  const product = transformShopifyProductDetails(data.product);
  return {
    ...product,
    descriptionHtml: sanitizeShopifyHtml(data.product.descriptionHtml),
    variantsComplete: product.variantsComplete && !response.errors?.length,
  };
}

const GET_PRODUCTS_BY_IDS_QUERY = gql(
  `#graphql
  query getProductsByIds($ids: [ID!]!, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    nodes(ids: $ids) {
      __typename
      ... on Product {
        ...ProductCardFields
      }
    }
  }
`,
  [PRODUCT_CARD_FRAGMENT],
);

export async function fetchProductsByIds({
  ids,
  locale = shopConfig.localization,
}: {
  ids: string[];
  locale?: CommerceLocale;
}): Promise<ProductCard[]> {
  if (ids.length === 0) return [];

  const response = await storefront.request(GET_PRODUCTS_BY_IDS_QUERY, {
    locale,
    variables: { ids: ids.map(decodeShopifyId) },
  });
  assertStorefrontOk(response, "getProductsByIds");
  const { data } = response;

  return data.nodes
    .flatMap((node) => (node?.__typename === "Product" ? [node] : []))
    .map(transformShopifyProductCard);
}

// Storefront search sorts by RELEVANCE or PRICE only.
function toSearchSort(sortBy: string | undefined): { reverse: boolean; sortKey: SearchSortKeys } {
  const parsed = sortBy ? parseSortByValue(sortBy) : undefined;
  return parsed?.sortKey === "PRICE"
    ? { reverse: parsed.reverse, sortKey: "PRICE" }
    : { reverse: false, sortKey: "RELEVANCE" };
}

const PRODUCTS_SEARCH_QUERY = gql(
  `#graphql
  query searchProducts($query: String!, $first: Int!, $after: String, $productFilters: [ProductFilter!], $sortKey: SearchSortKeys, $reverse: Boolean, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    search(
      query: $query
      first: $first
      after: $after
      productFilters: $productFilters
      sortKey: $sortKey
      reverse: $reverse
      types: PRODUCT
    ) {
      edges {
        cursor
        node {
          __typename
          ... on Product {
            ...FilterableProductCardFields
          }
        }
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
      productFilters {
        values {
          label
          input
        }
      }
    }
  }
`,
  [FILTERABLE_PRODUCT_CARD_FRAGMENT],
);

// `search` takes a free-text term, not a filter DSL; structured narrowing goes through `productFilters`.
function buildSearchQuery(query: string | undefined): string {
  return query?.trim() || "*";
}

// `products` drops variant/metafield filters, so /search must use the `search` field.
export async function fetchSearchIndexProducts(
  params: SearchIndexProductsParams,
): Promise<ProductPage> {
  const {
    cursor,
    filters = [],
    limit = 50,
    locale = shopConfig.localization,
    query,
    sortKey: sortBy,
  } = params;
  const sort = toSearchSort(sortBy);
  const response = await storefront.request(PRODUCTS_SEARCH_QUERY, {
    locale,
    variables: {
      after: cursor,
      first: limit,
      productFilters: toStorefrontFilters(filters),
      query: buildSearchQuery(query),
      reverse: sort.reverse,
      sortKey: sort.sortKey,
    },
  });
  assertStorefrontOk(response, "searchProducts");
  const { data } = response;
  const shopifyProducts = data.search.edges.flatMap((edge) =>
    edge.node.__typename === "Product" ? [edge.node] : [],
  );
  const selectedColor = getSelectedColorFilterLabel(filters, data.search.productFilters);
  return {
    pageInfo: data.search.pageInfo,
    products: shopifyProducts.map((product) =>
      transformFilteredShopifyProductCard(product, selectedColor),
    ),
  };
}

const SEARCH_FACETS_QUERY = gql(
  `#graphql
  query searchFacets($query: String!, $productFilters: [ProductFilter!], $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    search(
      query: $query
      productFilters: $productFilters
      types: PRODUCT
      first: 1
    ) {
      totalCount
      nodes {
        __typename
        ... on Product {
          priceRange {
            minVariantPrice {
              currencyCode
            }
          }
        }
      }
      productFilters {
        ...FilterFields
      }
    }
  }
`,
  [FILTER_FRAGMENT],
);

export async function fetchSearchFacets(params: SearchFacetsParams): Promise<SearchFacetsResult> {
  const { filters = [], locale = shopConfig.localization, query } = params;
  const response = await storefront.request(SEARCH_FACETS_QUERY, {
    locale,
    variables: {
      productFilters: toStorefrontFilters(filters),
      query: buildSearchQuery(query),
    },
  });
  assertStorefrontOk(response, "searchFacets");
  const { data } = response;
  const currencyCode = data.search.nodes.flatMap((node) =>
    node.__typename === "Product" ? [node.priceRange.minVariantPrice.currencyCode] : [],
  )[0];
  return {
    facets: transformShopifyFilters(data.search.productFilters, {
      activeFilters: filters,
      currencyCode,
    }),
    total: data.search.totalCount,
  };
}

// MANUAL is only valid for manual collections, so the merchant default covers both kinds.
function toCollectionSort(sortBy: string | undefined): {
  reverse: boolean;
  sortKey: ProductCollectionSortKeys;
} {
  const parsed = sortBy ? parseSortByValue(sortBy) : undefined;
  if (!parsed?.sortKey || parsed.sortKey === "MANUAL")
    return { reverse: false, sortKey: "COLLECTION_DEFAULT" };
  return { reverse: parsed.reverse, sortKey: parsed.sortKey };
}

const COLLECTION_PRODUCTS_QUERY = gql(
  `#graphql
  query collectionProducts($handle: String!, $first: Int!, $after: String, $sortKey: ProductCollectionSortKeys, $reverse: Boolean, $filters: [ProductFilter!], $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      id
      products(first: $first, after: $after, sortKey: $sortKey, reverse: $reverse, filters: $filters) {
        filters {
          ...FilterFields
        }
        edges {
          cursor
          node {
            ...FilterableProductCardFields
          }
        }
        pageInfo {
          hasNextPage
          hasPreviousPage
          startCursor
          endCursor
        }
      }
    }
  }
`,
  [FILTER_FRAGMENT, FILTERABLE_PRODUCT_CARD_FRAGMENT],
);

export async function fetchCollectionProducts(
  params: CollectionProductsParams,
): Promise<CollectionProductsResult> {
  const {
    collection,
    cursor,
    filters = [],
    limit = 50,
    locale = shopConfig.localization,
    sortKey: sortBy,
  } = params;
  const sort = toCollectionSort(sortBy);
  const response = await storefront.request(COLLECTION_PRODUCTS_QUERY, {
    locale,
    variables: {
      after: cursor,
      filters: toStorefrontFilters(filters),
      first: limit,
      handle: collection,
      reverse: sort.reverse,
      sortKey: sort.sortKey,
    },
  });
  assertStorefrontOk(response, "collectionProducts");
  const { data } = response;
  if (!data.collection) {
    return {
      collectionId: null,
      facets: { filters: [] },
      pageInfo: { endCursor: null, hasNextPage: false, hasPreviousPage: false, startCursor: null },
      products: [],
    };
  }
  const shopifyProducts = flattenConnection(data.collection.products);
  const selectedColor = getSelectedColorFilterLabel(filters, data.collection.products.filters);
  const products = shopifyProducts.map((product) =>
    transformFilteredShopifyProductCard(product, selectedColor),
  );
  return {
    collectionId: data.collection.id,
    facets: transformShopifyFilters(data.collection.products.filters, {
      activeFilters: filters,
      currencyCode: products[0]?.price.currencyCode,
    }),
    pageInfo: data.collection.products.pageInfo,
    products,
  };
}

const PRODUCT_RECOMMENDATIONS_QUERY = gql(
  `#graphql
  query productRecommendations($handle: String!, $intent: ProductRecommendationIntent!, $country: CountryCode, $language: LanguageCode) @inContext(country: $country, language: $language) {
    productRecommendations(productHandle: $handle, intent: $intent) {
      ...ProductCardFields
    }
  }
`,
  [PRODUCT_CARD_FRAGMENT],
);

export async function fetchProductRecommendations({
  handle,
  intent,
  locale = shopConfig.localization,
}: {
  handle: string;
  intent: ProductRecommendationIntent;
  locale?: CommerceLocale;
}): Promise<ProductCard[]> {
  const response = await storefront.request(PRODUCT_RECOMMENDATIONS_QUERY, {
    locale,
    variables: { handle, intent },
  });
  assertStorefrontOk(response, "productRecommendations");

  return (response.data.productRecommendations ?? []).map(transformShopifyProductCard);
}

const PRODUCT_OPTION_VALUES_QUERY = gql(`#graphql
  query productOptionValues($ids: [ID!]!) {
    nodes(ids: $ids) {
      __typename
      ... on Product {
        handle
        options {
          name
          optionValues {
            name
          }
        }
      }
    }
  }
`);

// ProductCardFields only carries the default variant's options, so other colors/sizes need this read.
export async function fetchProductOptionValues(ids: string[]): Promise<ProductOptionValues> {
  const byHandle: ProductOptionValues = new Map();
  if (ids.length === 0) return byHandle;

  const response = await storefront.request(PRODUCT_OPTION_VALUES_QUERY, { variables: { ids } });
  assertStorefrontOk(response, "productOptionValues");

  for (const node of response.data.nodes) {
    if (node?.__typename !== "Product") continue;
    const options = new Map<string, Set<string>>();
    for (const option of node.options) {
      options.set(
        option.name.toLowerCase(),
        new Set(option.optionValues.map((value) => value.name.toLowerCase())),
      );
    }
    byHandle.set(node.handle, options);
  }
  return byHandle;
}
