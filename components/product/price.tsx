import { cn } from "cn";
import type { ComponentProps } from "react";

import { formatPrice, formatUnitPrice } from "@/lib/money";
import type { UnitPrice as UnitPriceValue } from "@/lib/money/types";

interface PriceProps extends ComponentProps<"span"> {
  amount: string;
  currencyCode: string;
}

export function Price({ amount, currencyCode, className, ...props }: PriceProps) {
  return (
    <span
      className={cn("font-mono text-xl text-foreground tabular-nums tracking-tight", className)}
      {...props}
    >
      {formatPrice({ amount, currencyCode })}
    </span>
  );
}

interface UnitPriceProps extends ComponentProps<"span"> {
  unitPrice: UnitPriceValue;
}

export function UnitPrice({ className, unitPrice, ...props }: UnitPriceProps) {
  return (
    <span
      className={cn(
        "font-mono text-xs text-muted-foreground tabular-nums tracking-tight",
        className,
      )}
      {...props}
    >
      {formatUnitPrice(unitPrice)}
    </span>
  );
}
