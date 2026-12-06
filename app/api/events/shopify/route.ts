import { revalidateTag } from "next/cache";
import { z } from "zod";

import {
  getCollectionChangeTags,
  getContentChangeTags,
  getMetaobjectChangeTags,
  getProductChangeTags,
} from "@/lib/cache-tags/server";
import type { ContentType } from "@/lib/cache-tags/types";
import { shopConfig } from "@/lib/config";
import { verifyShopifyHmac } from "@/lib/shopify/hmac/server";

const SHOPIFY_APP_CLIENT_SECRET = process.env.SHOPIFY_APP_CLIENT_SECRET;

const RESOURCE = z.object({ handle: z.string().nullish() }).nullish();

const INVENTORY_ITEM = z
  .object({
    variants: z.object({
      nodes: z.array(z.object({ product: z.object({ handle: z.string(), id: z.string() }) })),
    }),
  })
  .nullish();

const FIELD_PATHS = z.array(z.string());

const DELIVERY = z.object({
  action: z.enum(["create", "delete", "update"]),
  data: z
    .object({
      collection: RESOURCE,
      inventoryItem: INVENTORY_ITEM,
      metaobject: RESOURCE,
      product: RESOURCE,
    })
    .nullish(),
  fields_changed: z
    .object({ added: FIELD_PATHS, removed: FIELD_PATHS, updated: FIELD_PATHS })
    .nullish(),
  query_variables: z
    .object({
      collectionId: z.string().optional(),
      metaobjectId: z.string().optional(),
      metaobjectType: z.string().optional(),
      productId: z.string().optional(),
    })
    .nullish(),
  topic: z.string(),
});

type Delivery = z.infer<typeof DELIVERY>;

const OVERSIZED_DELIVERY = z.object({ payload_url: z.url({ protocol: /^https$/ }) });

const CONTENT_TOPICS = new Map<string, ContentType>([
  ["Article", "article"],
  ["Blog", "blog"],
  ["Page", "page"],
]);

function getDeliveryTags({
  action,
  data,
  fields_changed,
  query_variables,
  topic,
}: Delivery): string[] {
  const fieldsChanged = fields_changed
    ? [...fields_changed.added, ...fields_changed.removed, ...fields_changed.updated]
    : undefined;
  if (topic === "Product") {
    return getProductChangeTags({
      action,
      fieldsChanged,
      handle: data?.product?.handle,
      id: query_variables?.productId,
    });
  }
  if (topic === "Collection") {
    return getCollectionChangeTags({
      action,
      fieldsChanged,
      handle: data?.collection?.handle,
      id: query_variables?.collectionId,
    });
  }
  // Product deliveries never report stock, so availability on the PDP and cards refreshes from InventoryItem.
  if (topic === "InventoryItem") {
    return [
      ...new Set(
        (data?.inventoryItem?.variants.nodes ?? []).flatMap(({ product }) =>
          getProductChangeTags({ action: "update", handle: product.handle, id: product.id }),
        ),
      ),
    ];
  }
  if (topic === "Metaobject") {
    return getMetaobjectChangeTags({
      handle: data?.metaobject?.handle,
      id: query_variables?.metaobjectId,
      type: query_variables?.metaobjectType,
    });
  }
  const contentType = CONTENT_TOPICS.get(topic);
  return contentType ? getContentChangeTags(contentType) : [];
}

export async function POST(request: Request) {
  if (!shopConfig.shopify.events.isEnabled || !SHOPIFY_APP_CLIENT_SECRET) {
    return new Response(null, { status: 404 });
  }

  const body = await request.text();

  if (
    !verifyShopifyHmac(body, request.headers.get("shopify-hmac-sha256"), SHOPIFY_APP_CLIENT_SECRET)
  ) {
    console.error("Invalid Shopify Events signature");
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  // Oversized deliveries move fields_changed, query_variables, and data behind a short-lived URL.
  const oversized = OVERSIZED_DELIVERY.safeParse(payload);
  if (oversized.success) {
    const response = await fetch(oversized.data.payload_url);
    if (!response.ok) return Response.json({ error: "Payload unavailable" }, { status: 502 });
    payload = { ...(payload as object), ...(await response.json()) };
  }

  const parsed = DELIVERY.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "Invalid payload" }, { status: 400 });

  const delivery = parsed.data;
  const tagsInvalidated = getDeliveryTags(delivery);
  for (const tag of tagsInvalidated) revalidateTag(tag, { expire: 0 });

  return Response.json({
    action: delivery.action,
    success: true,
    tagsInvalidated,
    topic: delivery.topic,
  });
}
