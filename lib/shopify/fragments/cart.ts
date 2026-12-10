import { gql } from "@shopify/hydrogen";

// Hydrogen's default fragment omits discount allocations, the selling plan name, and variant unit pricing.
export const CART_FRAGMENT = gql(/* GraphQL */ `
  fragment CartFragment on Cart {
    # 250 is the Storefront API's page-size maximum.
    lines(first: 250) {
      nodes {
        discountAllocations(lineLevelOnly: false) {
          __typename
          discountedAmount {
            amount
            currencyCode
          }
          ... on CartAutomaticDiscountAllocation {
            title
          }
          ... on CartCodeDiscountAllocation {
            code
          }
          ... on CartCustomDiscountAllocation {
            title
          }
        }
        merchandise {
          ... on ProductVariant {
            unitPrice {
              amount
              currencyCode
            }
            unitPriceMeasurement {
              referenceUnit
              referenceValue
            }
          }
        }
        sellingPlanAllocation {
          sellingPlan {
            name
          }
        }
      }
    }
  }
`);
