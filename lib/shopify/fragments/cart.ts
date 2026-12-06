import { gql } from "@shopify/hydrogen";

// Hydrogen's default fragment omits the selling plan name.
export const CART_FRAGMENT = gql(/* GraphQL */ `
  fragment CartFragment on Cart {
    # 250 is the Storefront API's page-size maximum.
    lines(first: 250) {
      nodes {
        sellingPlanAllocation {
          sellingPlan {
            name
          }
        }
      }
    }
  }
`);
