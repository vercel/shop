import type {
  CustomerAddress,
  CustomerOrder,
  CustomerOrderSummary,
  CustomerProfile,
  OrderDiscount,
  OrderFulfillment,
  OrderLineItem,
  OrderTrackingInfo,
} from "@/lib/customer/types";
import { toMinorUnits } from "@/lib/money";
import type { Money } from "@/lib/money/types";
import type {
  ShopifyCustomerAddress,
  ShopifyCustomerProfile,
  ShopifyLineItem,
  ShopifyMoney,
  ShopifyOrder,
  ShopifyOrderFulfillment,
  ShopifyOrderSummary,
} from "@/lib/shopify/transforms/customer/types";
import { transformImage } from "@/lib/shopify/transforms/product";

function transformMoney(money: ShopifyMoney): Money {
  return { amount: money.amount, currencyCode: money.currencyCode };
}

function transformPositiveMoney(money: ShopifyMoney | null | undefined): Money | null {
  if (!money) return null;
  const transformed = transformMoney(money);
  return toMinorUnits(Number(transformed.amount), transformed.currencyCode) > 0
    ? transformed
    : null;
}

function sanitizeTrackingUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function transformCustomerAddress(
  address: ShopifyCustomerAddress,
  defaultAddressId?: string | null,
): CustomerAddress {
  return {
    address1: address.address1 ?? null,
    address2: address.address2 ?? null,
    city: address.city ?? null,
    company: address.company ?? null,
    countryCode: address.countryCode ?? null,
    firstName: address.firstName ?? null,
    formatted: address.formatted,
    id: address.id,
    isDefault: defaultAddressId != null && address.id === defaultAddressId,
    lastName: address.lastName ?? null,
    phoneNumber: address.phoneNumber ?? null,
    zip: address.zip ?? null,
    zoneCode: address.zoneCode ?? null,
  };
}

export function transformOrderSummary(order: ShopifyOrderSummary): CustomerOrderSummary {
  return {
    financialStatus: order.financialStatus ?? null,
    fulfillmentStatus: order.fulfillmentStatus,
    id: order.id,
    name: order.name,
    number: order.number,
    processedAt: order.processedAt,
    totalPrice: transformMoney(order.totalPrice),
  };
}

function transformLineItem(item: ShopifyLineItem): OrderLineItem {
  return {
    giftCard: item.giftCard,
    id: item.id,
    image: transformImage(item.image),
    quantity: item.quantity,
    sellingPlanId: item.sellingPlan?.sellingPlanId ?? null,
    sellingPlanName: item.sellingPlan?.name ?? null,
    title: item.title,
    totalDiscount: transformPositiveMoney(item.totalDiscount),
    totalPrice: item.totalPrice ? transformMoney(item.totalPrice) : null,
    totalPriceBeforeDiscounts: item.totalPriceBeforeDiscounts
      ? transformMoney(item.totalPriceBeforeDiscounts)
      : null,
    variantId: item.variantId ?? null,
    variantTitle: item.variantTitle ?? null,
  };
}

function transformFulfillment(fulfillment: ShopifyOrderFulfillment): OrderFulfillment {
  const trackingInformation: OrderTrackingInfo[] = fulfillment.trackingInformation
    .map((entry) => ({
      company: entry.company?.trim() || null,
      number: entry.number?.trim() || null,
      url: sanitizeTrackingUrl(entry.url),
    }))
    .filter((entry) => Boolean(entry.company || entry.number || entry.url));

  return {
    createdAt: fulfillment.createdAt,
    estimatedDeliveryAt: fulfillment.estimatedDeliveryAt ?? null,
    id: fulfillment.id,
    latestShipmentStatus: fulfillment.latestShipmentStatus ?? null,
    status: fulfillment.status ?? null,
    trackingInformation,
  };
}

function transformOrderDiscounts(order: ShopifyOrder): OrderDiscount[] {
  const discounts: OrderDiscount[] = [];
  for (const discount of order.discountInformation.allOrderLevelAppliedDiscounts) {
    const amount = transformPositiveMoney(discount.discountValue);
    if (!amount) continue;
    discounts.push({
      amount,
      title: discount.title?.trim() || null,
    });
  }
  return discounts;
}

export function transformOrder(order: ShopifyOrder): CustomerOrder {
  return {
    ...transformOrderSummary(order),
    discounts: transformOrderDiscounts(order),
    fulfillments: order.fulfillments.nodes.map(transformFulfillment),
    lineItems: order.lineItems.nodes.map(transformLineItem),
    shippingAddress: order.shippingAddress ? transformCustomerAddress(order.shippingAddress) : null,
    statusPageUrl: order.statusPageUrl,
    subtotal: order.subtotal ? transformMoney(order.subtotal) : null,
    subtotalBeforeDiscounts: order.subtotalBeforeDiscounts
      ? transformMoney(order.subtotalBeforeDiscounts)
      : null,
    totalDiscounts: transformPositiveMoney(order.discountInformation.totalDiscounts),
    totalRefunded: transformPositiveMoney(order.totalRefunded),
    totalShipping: order.totalShipping ? transformMoney(order.totalShipping) : null,
    totalTax: order.totalTax ? transformMoney(order.totalTax) : null,
  };
}

export function transformCustomerProfile(customer: ShopifyCustomerProfile): CustomerProfile {
  return {
    email: customer.emailAddress?.emailAddress ?? "",
    firstName: customer.firstName ?? null,
    lastName: customer.lastName ?? null,
  };
}
