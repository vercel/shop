"use client";

import { useCartDrawer } from "@/components/cart/context";
import { Button } from "@/components/ui/button";
import { useCartForm } from "@/lib/cart/client";

interface BuyAgainButtonProps {
  quantity: number;
  sellingPlanId?: string;
  title: string;
  variantId: string;
}

export function BuyAgainButton({ quantity, sellingPlanId, title, variantId }: BuyAgainButtonProps) {
  const { formProps, register } = useCartForm();
  const { openOverlay } = useCartDrawer();

  return (
    <form
      {...formProps({
        afterSubmit: () => {
          openOverlay();
        },
      })}
    >
      <input type="hidden" {...register("merchandiseId", { value: variantId })} />
      <input type="hidden" {...register("quantity", { value: Math.max(1, quantity) })} />
      {sellingPlanId ? (
        <input type="hidden" {...register("sellingPlanId", { value: sellingPlanId })} />
      ) : null}
      <Button
        {...register("add")}
        aria-label={`Buy again: ${title}`}
        size="sm"
        type="submit"
        variant="outline"
      >
        Buy again
      </Button>
    </form>
  );
}
