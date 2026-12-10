import { cn } from "cn";
import type { ComponentProps } from "react";

import { DiscountBadge } from "@/components/product/discount-badge";
import { Price, UnitPrice } from "@/components/product/price";
import type { UnitPrice as UnitPriceValue } from "@/lib/money/types";
import { getDiscountPercent, isMarkedDown } from "@/lib/product";

interface ProductPriceProps extends ComponentProps<"div"> {
  amount: string;
  compareAtAmount?: string;
  currencyCode: string;
  unitPrice?: UnitPriceValue;
}

export function ProductPrice({
  amount,
  className,
  compareAtAmount,
  currencyCode,
  unitPrice,
  ...props
}: ProductPriceProps) {
  const markedDown = isMarkedDown(amount, compareAtAmount);
  const discountPercent = getDiscountPercent(amount, compareAtAmount);
  return (
    <div className={cn("grid gap-0.5", className)} {...props}>
      <div className="flex flex-wrap items-center gap-2.5">
        <Price amount={amount} currencyCode={currencyCode} className="text-xl" />
        {markedDown && (
          <Price
            amount={compareAtAmount}
            currencyCode={currencyCode}
            className="text-xl line-through text-foreground/35"
          />
        )}
        {discountPercent !== null ? <DiscountBadge percent={discountPercent} /> : null}
      </div>
      {unitPrice ? <UnitPrice className="text-sm" unitPrice={unitPrice} /> : null}
    </div>
  );
}
