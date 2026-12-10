"use client";

import type { CartLine as HydrogenCartLine } from "@shopify/hydrogen";
import { MinusIcon, PlusIcon, Trash2Icon } from "lucide-react";
import Image from "next/image";

import { UnitPrice } from "@/components/product/price";
import { ImagePlaceholder } from "@/components/ui/image-placeholder";
import { Link } from "@/components/ui/link";
import { useCart } from "@/lib/cart/client";
import type { CartLine } from "@/lib/cart/types";
import { formatPrice, isUnitPriceUnit } from "@/lib/money";
import type { UnitPrice as UnitPriceValue } from "@/lib/money/types";

import { CartLineForm } from "./line-form";
import { CartWarnings } from "./warnings";

interface CartLineItemsProps {
  lines: CartLine[];
}

export function CartLineItems({ lines }: CartLineItemsProps) {
  const keys = getLineRowKeys(lines);
  return (
    <ul className="grid gap-5" aria-label="Cart items">
      {lines.map((line, index) => (
        <CartLineItem key={keys[index]} item={line} />
      ))}
    </ul>
  );
}

// Shopify replaces a new line's `optimistic:` ID on confirmation, so rows key by the identity Hydrogen matches lines on.
function getLineRowKeys(lines: CartLine[]) {
  const keys = lines.map((line) =>
    JSON.stringify([
      line.merchandise?.id ?? line.id,
      line.sellingPlanAllocation?.sellingPlan.id ?? null,
      (line.attributes ?? []).map(({ key, value }) => JSON.stringify([key, value])).sort(),
    ]),
  );
  return keys.map((key, index) =>
    keys.indexOf(key) === keys.lastIndexOf(key) ? key : lines[index].id,
  );
}

interface CartLineItemProps {
  item: CartLine;
}

function CartLineItem({ item }: CartLineItemProps) {
  const isPending = useCart((state) => state.pending.lines.has(item.id));
  const isCostPending = useCart((state) =>
    Boolean(state.pending.cost || state.revalidating || state.pending.lines.has(item.id)),
  );
  const { cost, merchandise, quantity } = item;
  const instructions = "instructions" in item ? item.instructions : undefined;
  const canUpdateQuantity = !(
    instructions &&
    typeof instructions === "object" &&
    "canUpdateQuantity" in instructions &&
    instructions.canUpdateQuantity === false
  );
  const canRemove = !(
    instructions &&
    typeof instructions === "object" &&
    "canRemove" in instructions &&
    instructions.canRemove === false
  );
  const components = (item as HydrogenCartLine).lineComponents ?? [];
  const isOptimistic = item.id.startsWith("optimistic:");
  const currencyCode = cost.totalAmount.currencyCode;
  const finalUnitPrice = quantity > 0 ? Number(cost.totalAmount.amount) / quantity : 0;
  const sellingUnitPrice = Number(cost.amountPerQuantity.amount);
  const compareAtUnitPrice = Number(cost.compareAtAmountPerQuantity?.amount ?? 0);
  const originalUnitPrice =
    finalUnitPrice < sellingUnitPrice ? sellingUnitPrice : compareAtUnitPrice;
  const title = merchandise?.product.title || "Cart item";
  const variantLabel = merchandise?.selectedOptions?.length
    ? merchandise.selectedOptions.map((option) => option.value).join(" / ")
    : "";
  const lineName = variantLabel ? `${title}, ${variantLabel}` : title;
  const href = merchandise?.product.handle ? `/products/${merchandise.product.handle}` : undefined;
  const image = merchandise?.image;
  const imageContent = image?.url ? (
    <Image
      src={image.url}
      alt={image.altText || title}
      fill
      className="object-cover"
      sizes="100vw"
    />
  ) : (
    <ImagePlaceholder className="size-full" />
  );
  const price = (amount: number) => formatPrice({ amount: String(amount), currencyCode });
  const unitPrice = getCartLineUnitPrice(merchandise);

  return (
    <li className="flex gap-2.5" aria-busy={isPending || undefined} aria-label={title}>
      {href ? (
        <Link
          href={href}
          className="relative size-18 shrink-0 cursor-pointer self-start overflow-hidden transition-opacity hover:opacity-80"
        >
          {imageContent}
        </Link>
      ) : (
        <div className="relative size-18 shrink-0 self-start overflow-hidden">{imageContent}</div>
      )}
      <div className="grid min-h-18 min-w-0 flex-1 gap-2.5 pt-0.5">
        <div className="grid gap-2.5">
          <div className="grid gap-1">
            {href ? (
              <Link href={href} className="cursor-pointer transition-opacity hover:opacity-70">
                <h3 className="line-clamp-1 text-sm font-medium text-foreground">{title}</h3>
              </Link>
            ) : (
              <h3 className="line-clamp-1 text-sm font-medium text-foreground">{title}</h3>
            )}
            {variantLabel ? <p className="text-xs text-muted-foreground">{variantLabel}</p> : null}
            {item.sellingPlanAllocation ? (
              <p className="text-xs text-muted-foreground">
                {item.sellingPlanAllocation.sellingPlan.name || "Subscription"}
              </p>
            ) : null}
          </div>
          {components.length ? (
            <div className="grid gap-1">
              <p className="text-xs font-medium text-muted-foreground">Bundle Includes</p>
              <ul className="grid gap-0.5">
                {components.map((component) => (
                  <li
                    key={component.id}
                    className="flex items-center gap-1.5 text-xs text-muted-foreground"
                  >
                    <span className="truncate">
                      {component.merchandise?.product.title || "Bundle item"}
                    </span>
                    {component.quantity > 1 ? <span>×{component.quantity}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        <CartLineForm
          className="flex items-center gap-1.5 self-end"
          lineId={item.id}
          minQuantity={canRemove ? 0 : 1}
        >
          {(register) => (
            <>
              <div
                aria-label="Item quantity"
                className="grid h-6 grid-cols-[1.75rem_1.5rem_1.75rem] rounded-full ring-1 ring-border ring-inset"
                role="group"
              >
                <button
                  {...register("decrease")}
                  type="submit"
                  aria-label={`Decrease quantity: ${lineName}`}
                  className="flex h-6 cursor-pointer items-center justify-center p-0 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={isOptimistic || !canUpdateQuantity || quantity <= 1}
                >
                  <MinusIcon className="size-3 shrink-0" />
                </button>
                <input
                  key={quantity}
                  {...register("quantity", { interactive: true, value: quantity })}
                  aria-label={`Quantity: ${lineName}`}
                  className="h-6 w-6 rounded-full bg-transparent text-center text-xs font-medium tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed"
                  disabled={isOptimistic || !canUpdateQuantity}
                  max={99}
                  min={canRemove ? 0 : 1}
                />
                <button
                  {...register("increase")}
                  type="submit"
                  aria-label={`Increase quantity: ${lineName}`}
                  className="flex h-6 cursor-pointer items-center justify-center p-0 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={isOptimistic || !canUpdateQuantity || quantity >= 99}
                >
                  <PlusIcon className="size-3 shrink-0" />
                </button>
              </div>
              <button
                {...register("remove")}
                type="submit"
                className="flex cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                disabled={isOptimistic || !canRemove}
                aria-label={`Remove item: ${lineName}`}
              >
                <Trash2Icon className="size-4" />
              </button>
            </>
          )}
        </CartLineForm>
        <CartWarnings lineId={item.id} />
      </div>
      <div className="grid gap-0.5 self-start py-0.5 text-right font-mono text-sm tabular-nums tracking-tight">
        <span
          className="font-medium text-foreground data-[pending=true]:text-muted-foreground"
          data-pending={isCostPending || !currencyCode}
        >
          {isCostPending || !currencyCode ? "Updating…" : price(finalUnitPrice)}
        </span>
        {!isCostPending && currencyCode && originalUnitPrice > finalUnitPrice ? (
          <span className="text-xs text-muted-foreground line-through">
            {price(originalUnitPrice)}
          </span>
        ) : null}
        {!isCostPending && unitPrice ? <UnitPrice unitPrice={unitPrice} /> : null}
      </div>
    </li>
  );
}

function getCartLineUnitPrice(merchandise: CartLine["merchandise"]): UnitPriceValue | undefined {
  const unitPrice = merchandise?.unitPrice;
  const measurement = merchandise?.unitPriceMeasurement;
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
