"use client";

import { getShopPayButtonUrl } from "@shopify/hydrogen";
import { cn } from "cn";
import { CheckIcon, Loader2, MinusIcon, PlusIcon } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { useCartDrawer } from "@/components/cart/context";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/money";
import type { Money } from "@/lib/money/types";
import {
  clampQuantityToRule,
  getActiveVolumeTierIndex,
  getProductPurchaseOptions,
  getQuantityConstraints,
  getVolumePricingTiers,
  type QuantityConstraints,
} from "@/lib/product";
import { useProductForm } from "@/lib/product/client";
import type {
  ProductFormVariant,
  QuantityPriceBreak,
  SellingPlanAllocation,
} from "@/lib/product/types";

import { BuyWithShopLogo } from "./buy-with-shop-logo";

interface BuyButtonsProps {
  availableForSale?: boolean;
  buyWithShop?: boolean;
  fallbackVariant: ProductFormVariant | undefined;
  onAddToCart?: () => void;
  quantityPicker?: boolean;
}

export function BuyButtons({
  availableForSale = true,
  buyWithShop = true,
  fallbackVariant,
  onAddToCart,
  quantityPicker = true,
}: BuyButtonsProps) {
  const { formProps, pending, register, selectedVariant: storeVariant } = useProductForm();
  const selectedVariant = storeVariant ?? fallbackVariant;
  const isSelectionUnresolved = !storeVariant;
  const [isBuyingNow, setIsBuyingNow] = useState(false);
  const constraints = getQuantityConstraints(selectedVariant);
  const volumeTiers = getVolumePricingTiers(selectedVariant);
  const variantRuleKey = `${selectedVariant?.id ?? ""}:${constraints.min}:${constraints.increment}:${constraints.max}`;
  const [quantityState, setQuantityState] = useState({
    key: variantRuleKey,
    value: constraints.min,
  });
  if (quantityState.key !== variantRuleKey) {
    setQuantityState({
      key: variantRuleKey,
      value: clampQuantityToRule(quantityState.value, constraints),
    });
  }
  const quantity =
    quantityState.key === variantRuleKey
      ? quantityState.value
      : clampQuantityToRule(quantityState.value, constraints);
  const setQuantity = (next: number) =>
    setQuantityState({
      key: variantRuleKey,
      value: clampQuantityToRule(next, constraints),
    });
  const [purchaseOption, setPurchaseOption] = useState("");
  const { plans, selectedPlan } = getProductPurchaseOptions(selectedVariant, purchaseOption);
  const missingRequiredPlan = Boolean(selectedVariant?.requiresSellingPlan && !selectedPlan);
  const { openOverlay } = useCartDrawer();

  useEffect(() => {
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setIsBuyingNow(false);
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);
  if (!selectedVariant) {
    return null;
  }
  const requiresBundleConfiguration = selectedVariant.requiresBundleConfiguration;
  const isOutOfStock = !selectedVariant.availableForSale;
  // Keep href while buying: removing it during the click cancels the anchor's navigation.
  const buyNowUrl = getShopPayButtonUrl({
    disabled: isSelectionUnresolved || isOutOfStock || requiresBundleConfiguration || pending,
    variants: [{ id: selectedVariant.id, quantity }],
  });
  const getButtonText = () => {
    if (pending) return "Adding to Cart...";
    if (isSelectionUnresolved) return "Add to Cart";
    if (requiresBundleConfiguration) return "Choose bundle items";
    if (missingRequiredPlan) return "Subscription unavailable";
    if (isOutOfStock) return "Out of Stock";
    return "Add to Cart";
  };
  return (
    <form
      {...formProps({
        beforeSubmit: (event) => {
          if (
            isSelectionUnresolved ||
            isOutOfStock ||
            requiresBundleConfiguration ||
            missingRequiredPlan ||
            pending
          ) {
            event.preventDefault();
            return;
          }
          onAddToCart?.();
          openOverlay();
        },
      })}
      className="grid gap-2.5"
    >
      <PurchaseOptions
        disabled={pending || isSelectionUnresolved}
        onSelect={setPurchaseOption}
        plans={plans}
        price={selectedVariant.price}
        requiresSellingPlan={selectedVariant.requiresSellingPlan}
        selectedPlan={selectedPlan}
      />
      <VolumePricing
        constraints={constraints}
        disabled={pending || isSelectionUnresolved}
        onSelectQuantity={quantityPicker ? setQuantity : undefined}
        quantity={quantity}
        tiers={volumeTiers}
      />
      <input type="hidden" name="sellingPlanId" value={selectedPlan?.sellingPlan.id ?? ""} />
      <input type="hidden" {...register("merchandiseId", {})} />
      <input type="hidden" {...register("quantity", { value: quantity })} />
      <div className="flex flex-wrap gap-2.5">
        {quantityPicker ? (
          <div
            aria-label="Item quantity"
            className="grid h-12 w-32 shrink-0 grid-cols-[3rem_2rem_3rem] rounded-lg bg-background ring-1 ring-border ring-inset"
            role="group"
          >
            <button
              type="button"
              aria-label="Decrease quantity"
              className="flex size-12 cursor-pointer items-center justify-center p-0 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={quantity <= constraints.min}
              onClick={() => setQuantity(quantity - constraints.increment)}
            >
              <MinusIcon className="size-4 shrink-0" />
            </button>
            <span
              aria-live="polite"
              className="flex h-12 w-8 items-center justify-center text-sm font-medium tabular-nums"
              role="status"
            >
              {quantity}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              className="flex size-12 cursor-pointer items-center justify-center p-0 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={quantity >= constraints.max}
              onClick={() => setQuantity(quantity + constraints.increment)}
            >
              <PlusIcon className="size-4 shrink-0" />
            </button>
          </div>
        ) : null}
        <Button
          {...register("addToCart", {})}
          data-selection-unresolved={isSelectionUnresolved && !pending}
          disabled={
            isSelectionUnresolved ||
            isOutOfStock ||
            requiresBundleConfiguration ||
            missingRequiredPlan ||
            pending
          }
          className="h-12 min-w-40 flex-1 justify-center data-[selection-unresolved=true]:disabled:opacity-100"
        >
          {getButtonText()}
        </Button>
      </div>
      {buyWithShop && !selectedPlan && !selectedVariant.requiresSellingPlan ? (
        <a
          aria-busy={isBuyingNow || undefined}
          aria-disabled={buyNowUrl ? undefined : true}
          aria-label="Buy with Shop Pay"
          className={cn(
            "flex h-12 w-full cursor-pointer items-center justify-center rounded-lg bg-shop px-4 text-white transition-colors hover:bg-shop/85 aria-busy:pointer-events-none aria-disabled:cursor-not-allowed aria-disabled:opacity-50 data-[selection-unresolved=true]:aria-disabled:opacity-100",
            !availableForSale && "invisible",
          )}
          data-selection-unresolved={isSelectionUnresolved}
          href={buyNowUrl ?? undefined}
          onClick={(event) => {
            if (!buyNowUrl || isBuyingNow) {
              event.preventDefault();
              return;
            }
            setIsBuyingNow(true);
          }}
          rel="nofollow"
        >
          {isBuyingNow ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <>
              <span className="sr-only">Buy with</span>
              <BuyWithShopLogo aria-hidden="true" className="h-auto w-24.5" />
            </>
          )}
        </a>
      ) : null}
    </form>
  );
}

interface PurchaseOptionsProps {
  disabled?: boolean;
  onSelect?: (id: string) => void;
  plans: SellingPlanAllocation[];
  price: Money;
  requiresSellingPlan: boolean;
  selectedPlan: SellingPlanAllocation | undefined;
}

export function PurchaseOptions({
  disabled = false,
  onSelect,
  plans,
  price,
  requiresSellingPlan,
  selectedPlan,
}: PurchaseOptionsProps) {
  const purchaseOptionId = useId();
  if (plans.length === 0) return null;

  return (
    <fieldset className="grid gap-2.5" disabled={disabled}>
      <legend className="pb-2.5 text-sm font-medium">Purchase options</legend>
      {[
        ...(!requiresSellingPlan ? [{ id: "", name: "One-time purchase", price }] : []),
        ...plans.map((allocation) => ({
          id: allocation.sellingPlan.id,
          name: allocation.sellingPlan.name,
          price: allocation.price,
        })),
      ].map((option) => (
        <label
          key={option.id}
          className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border p-4 has-checked:border-foreground has-disabled:cursor-not-allowed has-disabled:opacity-50"
        >
          <input
            type="radio"
            name={purchaseOptionId}
            value={option.id}
            checked={(selectedPlan?.sellingPlan.id ?? "") === option.id}
            onChange={onSelect ? () => onSelect(option.id) : undefined}
            readOnly={!onSelect}
            className="size-4 cursor-pointer accent-foreground disabled:cursor-not-allowed"
          />
          <span className="flex flex-1 flex-wrap items-center justify-between gap-2.5 text-sm">
            <span>{option.name}</span>
            <span className="tabular-nums">{formatPrice(option.price)}</span>
          </span>
        </label>
      ))}
      {selectedPlan ? (
        <p className="text-sm text-muted-foreground">
          Recurring purchase.{" "}
          {selectedPlan.sellingPlan.description || "Subscription details are shown at checkout."}
        </p>
      ) : null}
    </fieldset>
  );
}

interface VolumePricingProps {
  constraints: QuantityConstraints;
  disabled?: boolean;
  onSelectQuantity?: (quantity: number) => void;
  quantity: number;
  tiers: QuantityPriceBreak[];
}

export function VolumePricing({
  constraints,
  disabled = false,
  onSelectQuantity,
  quantity,
  tiers,
}: VolumePricingProps) {
  if (!constraints.hasCustomRules && tiers.length === 0) return null;

  const rules: string[] = [];
  if (constraints.increment > 1) rules.push(`Increments of ${constraints.increment}`);
  if (constraints.min > 1) rules.push(`Min ${constraints.min}`);
  if (constraints.maximum !== undefined) rules.push(`Max ${constraints.maximum}`);

  const activeTierIndex = getActiveVolumeTierIndex(tiers, quantity);

  return (
    <div
      className="overflow-hidden rounded-lg border border-border text-sm"
      data-slot="volume-pricing"
    >
      <div className="grid gap-0.5 bg-muted/40 px-4 py-2.5">
        <p className="font-medium text-foreground">
          {tiers.length > 0 ? "Volume pricing" : "Quantity rules"}
        </p>
        {rules.length > 0 ? (
          <p className="text-xs text-muted-foreground">{rules.join(" · ")}</p>
        ) : null}
      </div>
      {tiers.length > 0 ? (
        <ul className="grid divide-y divide-border border-t border-border">
          {tiers.map((tier, index) => {
            const isActive = index === activeTierIndex;
            const rowClasses = cn(
              "flex w-full items-center justify-between gap-2.5 px-4 py-2 text-left transition-colors",
              isActive
                ? "bg-muted/50 font-medium text-foreground"
                : "text-muted-foreground hover:bg-muted/30 hover:text-foreground",
            );
            const content = (
              <>
                <span className="tabular-nums">{`${tier.minimumQuantity}+`}</span>
                <span className="flex items-center gap-1.5 font-mono tabular-nums tracking-tight">
                  {isActive ? <CheckIcon aria-hidden="true" className="size-3.5 shrink-0" /> : null}
                  <span>{`${formatPrice(tier.price)} / ea`}</span>
                </span>
              </>
            );
            return (
              <li key={tier.minimumQuantity}>
                {onSelectQuantity ? (
                  <button
                    aria-current={isActive ? "true" : undefined}
                    className={cn(rowClasses, "cursor-pointer disabled:cursor-not-allowed")}
                    disabled={disabled}
                    onClick={() => onSelectQuantity(tier.minimumQuantity)}
                    type="button"
                  >
                    {content}
                  </button>
                ) : (
                  <div className={rowClasses}>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
