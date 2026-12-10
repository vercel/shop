import { gql } from "@shopify/hydrogen";

import { BUNDLE_SIGNAL_FRAGMENT } from "@/lib/shopify/fragments/bundle";

// Money and Image selections are inlined so diamond-shaped fragment composition never emits one leaf fragment twice.

export const PRODUCT_VARIANT_FRAGMENT = gql(
  `#graphql
  fragment ProductVariantFields on ProductVariant {
    id
    title
    unitPrice {
      amount
      currencyCode
    }
    unitPriceMeasurement {
      referenceUnit
      referenceValue
    }
    availableForSale
    price {
      amount
        currencyCode
    }
    compareAtPrice {
      amount
        currencyCode
    }
    selectedOptions {
      name
      value
    }
    image {
      url
        altText
        width
        height
    }
    product {
      handle
      requiresSellingPlan
      title
    }
    quantityPriceBreaks(first: 10) {
      nodes {
        minimumQuantity
        price {
          amount
          currencyCode
        }
      }
    }
    quantityRule {
      increment
      maximum
      minimum
    }
    sellingPlanAllocations(first: 100) {
      nodes {
        priceAdjustments {
          compareAtPrice {
            amount
            currencyCode
          }
          price {
            amount
            currencyCode
          }
        }
        sellingPlan {
          description
          id
          name
          recurringDeliveries
        }
      }
    }
  }
`,
);
export const PURCHASABLE_PRODUCT_VARIANT_FRAGMENT = gql(
  `#graphql
  fragment PurchasableProductVariantFields on ProductVariant {
    ...BundleSignalFields
    ...ProductVariantFields
  }
`,
  [BUNDLE_SIGNAL_FRAGMENT, PRODUCT_VARIANT_FRAGMENT],
);
