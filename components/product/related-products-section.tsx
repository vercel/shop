import { Suspense } from "react";

import { ProductCard, ProductCardSkeleton } from "@/components/product-card/product-card";
import { getProductRecommendations } from "@/lib/product/server";

function RelatedProductsSectionSkeleton({ limit }: { limit: number }) {
  return (
    <div className="grid gap-4">
      <h2 className="text-2xl sm:text-3xl">You May Also Like</h2>
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {Array.from({ length: limit }, (_, index) => (
          <ProductCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

interface RelatedProductsSectionProps {
  handle: string;
  limit: number;
  productId: string;
}

async function Render({ handle, limit, productId }: RelatedProductsSectionProps) {
  const related = await getProductRecommendations({ handle, intent: "RELATED", productId });
  if (related.length === 0) return null;
  return (
    <div className="grid gap-4">
      <h2 className="text-2xl sm:text-3xl">You May Also Like</h2>
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {related.slice(0, limit).map((product) => (
          <ProductCard key={product.id} product={product} outOfStockText="Out of Stock" />
        ))}
      </div>
    </div>
  );
}

export function RelatedProductsSection({ handle, limit, productId }: RelatedProductsSectionProps) {
  return (
    <Suspense fallback={<RelatedProductsSectionSkeleton limit={limit} />}>
      <Render handle={handle} limit={limit} productId={productId} />
    </Suspense>
  );
}
