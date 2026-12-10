import { gql } from "@shopify/hydrogen/customer-account";

import { ADDRESS_FRAGMENT } from "@/lib/shopify/fragments/customer-address";

export const ORDER_SUMMARY_FRAGMENT = gql(`#graphql
  fragment OrderSummaryFields on Order {
    financialStatus
    fulfillmentStatus
    id
    name
    number
    processedAt
    totalPrice {
      amount
      currencyCode
    }
  }
`);

export const ORDER_FRAGMENT = gql(
  `#graphql
  fragment OrderFields on Order {
    ...OrderSummaryFields
    discountInformation {
      allOrderLevelAppliedDiscounts {
        discountValue {
          amount
          currencyCode
        }
        title
      }
      totalDiscounts {
        amount
        currencyCode
      }
    }
    fulfillments(first: 20) {
      nodes {
        createdAt
        estimatedDeliveryAt
        id
        latestShipmentStatus
        status
        trackingInformation {
          company
          number
          url
        }
      }
    }
    lineItems(first: 50) {
      nodes {
        giftCard
        id
        image {
          altText
          height
          url
          width
        }
        quantity
        sellingPlan {
          name
          sellingPlanId
        }
        title
        totalDiscount {
          amount
          currencyCode
        }
        totalPrice {
          amount
          currencyCode
        }
        totalPriceBeforeDiscounts {
          amount
          currencyCode
        }
        variantId
        variantTitle
      }
    }
    shippingAddress {
      ...AddressFields
    }
    statusPageUrl
    subtotal {
      amount
      currencyCode
    }
    subtotalBeforeDiscounts {
      amount
      currencyCode
    }
    totalRefunded {
      amount
      currencyCode
    }
    totalShipping {
      amount
      currencyCode
    }
    totalTax {
      amount
      currencyCode
    }
  }
`,
  [ADDRESS_FRAGMENT, ORDER_SUMMARY_FRAGMENT],
);
