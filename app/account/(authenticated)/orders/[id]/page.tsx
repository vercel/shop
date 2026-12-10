import { ExternalLinkIcon, PackageIcon, TagIcon } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BuyAgainButton } from "@/components/account/buy-again-button";
import {
  humanizeStatus,
  OrderStatusBadge,
  ShipmentStatusBadge,
} from "@/components/account/order-display";
import { AccountPageHeader } from "@/components/account/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/content";
import type { OrderFulfillment, OrderLineItem } from "@/lib/customer/types";
import { formatPrice, toMinorUnits } from "@/lib/money";
import type { Money } from "@/lib/money/types";
import { fetchCustomerOrder } from "@/lib/shopify/operations/customer/server";

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<OrderDetailSkeleton />}>
      <OrderDetailContent params={params} />
    </Suspense>
  );
}

async function OrderDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!id) notFound();
  const order = await fetchCustomerOrder(id);
  if (!order) notFound();

  const subtotal =
    order.discounts.length > 0 ? (order.subtotalBeforeDiscounts ?? order.subtotal) : order.subtotal;

  return (
    <>
      <AccountPageHeader title={order.name} description={formatDate(order.processedAt, "medium")} />

      <div className="flex flex-wrap items-center gap-2">
        <OrderStatusBadge status={order.fulfillmentStatus} />
        {order.financialStatus ? (
          <Badge variant="outline">{humanizeStatus(order.financialStatus)}</Badge>
        ) : null}
      </div>

      {order.fulfillments.length > 0 ? (
        <OrderFulfillments fulfillments={order.fulfillments} />
      ) : null}

      <ul className="grid divide-y rounded-lg border">
        {order.lineItems.map((item) => (
          <OrderLineItemRow key={item.id} item={item} />
        ))}
      </ul>

      <dl className="grid gap-2 rounded-lg border p-4 text-sm">
        <SummaryRow label="Subtotal" money={subtotal} />
        {order.discounts.map((discount, index) => (
          <div
            key={`${discount.title ?? "discount"}-${index}`}
            className="flex items-center justify-between gap-2"
          >
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <TagIcon aria-hidden="true" className="size-3.5 shrink-0" />
              <span>{discount.title || "Discount"}</span>
            </dt>
            <dd className="font-mono tabular-nums">{`-${formatPrice(discount.amount)}`}</dd>
          </div>
        ))}
        <SummaryRow label="Shipping" money={order.totalShipping} />
        <SummaryRow label="Tax" money={order.totalTax} />
        <div className="flex items-center justify-between border-t pt-2 font-medium">
          <dt>Total</dt>
          <dd className="font-mono tabular-nums">{formatPrice(order.totalPrice)}</dd>
        </div>
        {order.discounts.length === 0 && order.totalDiscounts ? (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <dt className="flex items-center gap-1.5">
              <TagIcon aria-hidden="true" className="size-3 shrink-0" />
              <span>Total savings</span>
            </dt>
            <dd className="font-mono tabular-nums">{formatPrice(order.totalDiscounts)}</dd>
          </div>
        ) : null}
        {order.totalRefunded ? (
          <div className="flex items-center justify-between text-muted-foreground">
            <dt>Refunded</dt>
            <dd className="font-mono tabular-nums">{`-${formatPrice(order.totalRefunded)}`}</dd>
          </div>
        ) : null}
      </dl>

      {order.shippingAddress && order.shippingAddress.formatted.length > 0 ? (
        <div className="grid gap-2 rounded-lg border p-4">
          <h2 className="text-sm font-medium">Shipping address</h2>
          <address className="text-sm text-muted-foreground not-italic">
            {order.shippingAddress.formatted.map((line, index) => (
              <span key={index} className="block">
                {line}
              </span>
            ))}
          </address>
        </div>
      ) : null}

      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          render={<a href={order.statusPageUrl} target="_blank" rel="noopener noreferrer" />}
        >
          View order status
        </Button>
      </div>
    </>
  );
}

function OrderFulfillments({ fulfillments }: { fulfillments: OrderFulfillment[] }) {
  return (
    <section aria-label="Shipments" className="grid gap-3" data-slot="order-fulfillments">
      {fulfillments.map((fulfillment, index) => {
        const badgeStatus = fulfillment.latestShipmentStatus ?? fulfillment.status;
        return (
          <div key={fulfillment.id} className="grid gap-3 rounded-lg border p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PackageIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                <h2 className="font-medium">
                  {fulfillments.length > 1 ? `Shipment ${index + 1}` : "Shipment"}
                </h2>
              </div>
              {badgeStatus ? <ShipmentStatusBadge status={badgeStatus} /> : null}
            </div>
            <div className="grid gap-0.5 text-xs text-muted-foreground">
              <p>{`Fulfilled ${formatDate(fulfillment.createdAt, "medium")}`}</p>
              {fulfillment.estimatedDeliveryAt ? (
                <p>{`Estimated delivery ${formatDate(fulfillment.estimatedDeliveryAt, "medium")}`}</p>
              ) : null}
            </div>
            {fulfillment.trackingInformation.length > 0 ? (
              <ul className="grid gap-2 border-t pt-3">
                {fulfillment.trackingInformation.map((tracking, trackingIndex) => (
                  <li
                    key={`${tracking.number ?? tracking.url ?? "tracking"}-${trackingIndex}`}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="grid gap-0.5">
                      {tracking.company ? (
                        <span className="text-xs text-muted-foreground">{tracking.company}</span>
                      ) : null}
                      {tracking.number ? (
                        <span className="font-mono text-xs tabular-nums">{tracking.number}</span>
                      ) : null}
                    </div>
                    {tracking.url ? (
                      <Button
                        size="sm"
                        variant="outline"
                        render={<a href={tracking.url} target="_blank" rel="noopener noreferrer" />}
                      >
                        Track package
                        <ExternalLinkIcon aria-hidden="true" className="size-3.5" />
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

function OrderLineItemRow({ item }: { item: OrderLineItem }) {
  const showOriginalPrice = Boolean(
    item.totalDiscount &&
    item.totalPrice &&
    item.totalPriceBeforeDiscounts &&
    toMinorUnits(
      Number(item.totalPriceBeforeDiscounts.amount),
      item.totalPriceBeforeDiscounts.currencyCode,
    ) > toMinorUnits(Number(item.totalPrice.amount), item.totalPrice.currencyCode),
  );

  return (
    <li className="flex flex-wrap items-center gap-3 p-3">
      <div className="relative size-14 shrink-0 overflow-hidden rounded-md bg-muted">
        {item.image ? (
          <Image
            src={item.image.url}
            alt={item.image.altText}
            fill
            className="object-cover"
            sizes="100vw"
          />
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{item.title}</p>
        {item.variantTitle ? (
          <p className="truncate text-xs text-muted-foreground">{item.variantTitle}</p>
        ) : null}
        {item.sellingPlanName ? (
          <p className="truncate text-xs text-muted-foreground">{item.sellingPlanName}</p>
        ) : null}
        <p className="text-xs text-muted-foreground">× {item.quantity}</p>
      </div>
      <div className="flex items-center gap-3">
        {item.totalPrice ? (
          <div className="grid text-right font-mono text-sm tabular-nums">
            <span>{formatPrice(item.totalPrice)}</span>
            {showOriginalPrice && item.totalPriceBeforeDiscounts ? (
              <span className="text-xs text-muted-foreground line-through">
                {formatPrice(item.totalPriceBeforeDiscounts)}
              </span>
            ) : null}
          </div>
        ) : null}
        {item.variantId && !item.giftCard && (!item.sellingPlanName || item.sellingPlanId) ? (
          <BuyAgainButton
            quantity={item.quantity}
            sellingPlanId={item.sellingPlanId ?? undefined}
            title={item.title}
            variantId={item.variantId}
          />
        ) : null}
      </div>
    </li>
  );
}

function SummaryRow({ label, money }: { label: string; money: Money | null }) {
  if (!money) return null;
  return (
    <div className="flex items-center justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-mono tabular-nums">{formatPrice(money)}</dd>
    </div>
  );
}

function OrderDetailSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-4">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-24 w-full rounded-lg" />
      <Skeleton className="h-32 w-full rounded-lg" />
    </div>
  );
}
