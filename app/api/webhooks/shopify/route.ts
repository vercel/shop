import { revalidateTag } from "next/cache";
import { z } from "zod";

import {
  getCollectionChangeTags,
  getMetaobjectChangeTags,
  getProductChangeTags,
} from "@/lib/cache-tags/server";
import type { ResourceAction } from "@/lib/cache-tags/types";
import { shopConfig } from "@/lib/config";
import { verifyShopifyHmac } from "@/lib/shopify/hmac/server";

const SHOPIFY_WEBHOOK_SECRET = process.env.SHOPIFY_WEBHOOK_SECRET;

const WEBHOOK_PAYLOAD = z.object({
  admin_graphql_api_id: z.string().nullish(),
  handle: z.string().nullish(),
  id: z.union([z.number(), z.string()]).nullish(),
  type: z.string().nullish(),
});

type WebhookPayload = z.infer<typeof WEBHOOK_PAYLOAD>;

function parsePayload(topic: string, body: string): WebhookPayload {
  try {
    const parsed = WEBHOOK_PAYLOAD.safeParse(JSON.parse(body));
    if (parsed.success) return parsed.data;
  } catch {}
  console.error(`[Shopify Webhook] Could not parse ${topic} payload; only broad tags invalidated`);
  return {};
}

// Metaobject payloads carry the GID in `id`, and older payloads only a numeric ID, so normalize to the GID the tag builders expect.
function toGid(type: string, payload: WebhookPayload): string | undefined {
  if (payload.admin_graphql_api_id) return payload.admin_graphql_api_id;
  if (payload.id === undefined || payload.id === null) return undefined;
  const id = String(payload.id);
  return id.startsWith("gid://") ? id : `gid://shopify/${type}/${id}`;
}

function getWebhookTags(topic: string, body: string): string[] {
  const [resource, event] = topic.split("/");
  if (resource !== "collections" && resource !== "metaobjects" && resource !== "products") {
    return [];
  }

  const action: ResourceAction = event === "create" || event === "delete" ? event : "update";
  const payload = parsePayload(topic, body);

  if (resource === "products") {
    return getProductChangeTags({ action, handle: payload.handle, id: toGid("Product", payload) });
  }
  if (resource === "collections") {
    return getCollectionChangeTags({
      action,
      handle: payload.handle,
      id: toGid("Collection", payload),
    });
  }
  return getMetaobjectChangeTags({
    handle: payload.handle,
    id: toGid("Metaobject", payload),
    type: payload.type,
  });
}

export async function POST(request: Request) {
  if (!shopConfig.shopify.webhooks.isEnabled || !SHOPIFY_WEBHOOK_SECRET) {
    return new Response(null, { status: 404 });
  }

  const body = await request.text();
  const hmacHeader = request.headers.get("x-shopify-hmac-sha256");
  const topic = request.headers.get("x-shopify-topic");

  if (!verifyShopifyHmac(body, hmacHeader, SHOPIFY_WEBHOOK_SECRET)) {
    console.error("Invalid Shopify webhook signature");
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  if (!topic) {
    return Response.json({ error: "Missing topic header" }, { status: 400 });
  }

  const tagsInvalidated = getWebhookTags(topic, body);
  for (const tag of tagsInvalidated) revalidateTag(tag, { expire: 0 });

  return Response.json({
    success: true,
    tagsInvalidated,
    topic,
  });
}
