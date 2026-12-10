import type { Cart } from "@/lib/cart/types";
import { fromMinorUnits, toMinorUnits } from "@/lib/money";
import type { Money } from "@/lib/money/types";

export const CART_NOTE_MAX_LENGTH = 1000;

export interface CartAppliedDiscount {
  amount: Money;
  kind: "automatic" | "code" | "custom";
  label: string;
}

export interface CartDiscountSummary {
  discounts: CartAppliedDiscount[];
  subtotal: Money | null;
  totalSavings: Money | null;
}

export function getCartDiscountSummary(cart: Cart): CartDiscountSummary {
  const currencyCode = cart.cost.totalAmount.currencyCode;
  if (!currencyCode) {
    return { discounts: [], subtotal: null, totalSavings: null };
  }

  const grouped = new Map<
    string,
    { kind: CartAppliedDiscount["kind"]; label: string; minor: number }
  >();
  let totalSavingsMinor = 0;
  let subtotalMinor = 0;

  for (const line of cart.lines.nodes) {
    if (line.cost.subtotalAmount.currencyCode === currencyCode) {
      subtotalMinor += toMinorUnits(Number(line.cost.subtotalAmount.amount), currencyCode);
    }
    for (const allocation of line.discountAllocations ?? []) {
      if (allocation.discountedAmount.currencyCode !== currencyCode) continue;
      const minor = toMinorUnits(Number(allocation.discountedAmount.amount), currencyCode);
      if (minor <= 0) continue;

      const entry = parseDiscountAllocation(allocation);
      if (!entry) continue;

      const key = `${entry.kind}:${entry.label.toLowerCase()}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.minor += minor;
      } else {
        grouped.set(key, { kind: entry.kind, label: entry.label, minor });
      }
      totalSavingsMinor += minor;
    }
  }

  if (totalSavingsMinor <= 0) {
    return { discounts: [], subtotal: null, totalSavings: null };
  }

  return {
    discounts: Array.from(grouped.values()).map(({ kind, label, minor }) => ({
      amount: fromMinorUnits(minor, currencyCode),
      kind,
      label,
    })),
    subtotal: fromMinorUnits(subtotalMinor, currencyCode),
    totalSavings: fromMinorUnits(totalSavingsMinor, currencyCode),
  };
}

function parseDiscountAllocation(
  allocation: NonNullable<Cart["lines"]["nodes"][number]["discountAllocations"]>[number],
): { kind: CartAppliedDiscount["kind"]; label: string } | null {
  if (allocation.__typename === "CartAutomaticDiscountAllocation" && "title" in allocation) {
    const title = allocation.title.trim();
    return title ? { kind: "automatic", label: title } : null;
  }
  if (allocation.__typename === "CartCodeDiscountAllocation" && "code" in allocation) {
    const code = allocation.code.trim();
    return code ? { kind: "code", label: code } : null;
  }
  if (allocation.__typename === "CartCustomDiscountAllocation" && "title" in allocation) {
    const title = allocation.title.trim();
    return title ? { kind: "custom", label: title } : null;
  }
  return null;
}
