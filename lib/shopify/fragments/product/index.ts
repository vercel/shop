import { gql } from "@shopify/hydrogen";

import { BUNDLE_SIGNAL_FRAGMENT } from "@/lib/shopify/fragments/bundle";
import { TAXONOMY_CATEGORY_FRAGMENT } from "@/lib/shopify/fragments/taxonomy";
import { PRODUCT_VARIANT_FRAGMENT } from "@/lib/shopify/fragments/variant";

// Money and Image selections are inlined so diamond-shaped fragment composition never emits one leaf fragment twice.

export const PRODUCT_FRAGMENT = gql(
  `#graphql
  fragment ProductFields on Product {
    id
    title
    handle
    description
    descriptionHtml
    vendor
    updatedAt
    availableForSale
    isGiftCard
    featuredImage {
      url
        altText
        width
        height
    }
    media(first: 10) {
      edges {
        node {
          __typename
          ... on MediaImage {
            image {
              url
        altText
        width
        height
            }
          }
          ... on ExternalVideo {
            id
            alt
            embedUrl
            host
            originUrl
            previewImage {
              url
              altText
              width
              height
            }
          }
          ... on Video {
            previewImage {
              url
        altText
        width
        height
            }
            sources {
              url
              mimeType
              width
              height
            }
          }
        }
      }
    }
    priceRange {
      minVariantPrice {
        amount
        currencyCode
      }
      maxVariantPrice {
        amount
        currencyCode
      }
    }
    compareAtPriceRange {
      minVariantPrice {
        amount
        currencyCode
      }
      maxVariantPrice {
        amount
        currencyCode
      }
    }
    encodedVariantExistence
    encodedVariantAvailability
    variantsCount {
      count
    }
    selectedOrFirstAvailableVariant {
      ...ProductVariantFields
      sku
    }
    options {
      id
      name
      optionValues {
        name
        swatch {
          color
          image {
            previewImage {
              url
            }
          }
        }
        firstSelectableVariant {
          ...ProductVariantFields
        }
      }
    }
    adjacentVariants {
      ...ProductVariantFields
    }
    seo {
      title
      description
    }
    category {
      ...TaxonomyCategoryFields
    }
  }
`,
  [PRODUCT_VARIANT_FRAGMENT, TAXONOMY_CATEGORY_FRAGMENT],
);

export const PRODUCT_WITH_VARIANTS_FRAGMENT = gql(
  `#graphql
  fragment ProductWithVariantsFields on Product {
    ...ProductFields
    selectedOrFirstAvailableVariant {
      ...BundleSignalFields
    }
    # 250 is the Storefront API's page-size maximum; variantsComplete reports a longer list.
    variants(first: 250) {
      pageInfo {
        hasNextPage
      }
      edges {
        node {
          ...ProductVariantFields
          ...BundleSignalFields
        }
      }
    }
  }
`,
  [BUNDLE_SIGNAL_FRAGMENT, PRODUCT_FRAGMENT],
);

// Card fields refresh listings only when their Shopify Events paths are in PRODUCT_CARD_FIELDS in lib/cache-tags/server.ts.
export const PRODUCT_CARD_FRAGMENT = gql(
  `#graphql
  fragment ProductCardFields on Product {
    id
    title
    handle
    vendor
    availableForSale
    isGiftCard
    featuredImage {
      url
        altText
        width
        height
    }
    priceRange {
      minVariantPrice {
        amount
        currencyCode
      }
      maxVariantPrice {
        amount
        currencyCode
      }
    }
    compareAtPriceRange {
      minVariantPrice {
        amount
        currencyCode
      }
    }
    selectedOrFirstAvailableVariant {
      selectedOptions {
        name
        value
      }
    }
  }
`,
);

export const FILTERABLE_PRODUCT_CARD_FRAGMENT = gql(
  `#graphql
  fragment FilterableProductCardFields on Product {
    ...ProductCardFields
    options {
      name
      optionValues {
        name
        swatch {
          color
          image {
            previewImage {
              url
            }
          }
        }
        firstSelectableVariant {
          image {
            url
        altText
        width
        height
          }
          selectedOptions {
            name
            value
          }
        }
      }
    }
  }
`,
  [PRODUCT_CARD_FRAGMENT],
);
