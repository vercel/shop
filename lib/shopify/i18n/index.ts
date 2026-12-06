import { defineShopifyI18n } from "@shopify/hydrogen";

import type { CommerceLocale } from "@/lib/config/types";

// The storefront resolves the locale itself, so Hydrogen gets a single-locale definition and never matches one from the URL.
export function getShopifyI18n({ country, language }: CommerceLocale) {
  return defineShopifyI18n({ defaultLocale: { country, language } });
}
