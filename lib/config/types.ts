import type { ConsentConfig, ShopifyLocale } from "@shopify/hydrogen";
import type { initBotId } from "botid/client/core";
import type { NextConfig } from "next";

export type CommerceLocale = ShopifyLocale;

export interface NextConfigContext {
  defaultConfig: NextConfig;
}

export type NextConfigFactory = (
  phase: string,
  context: NextConfigContext,
) => NextConfig | Promise<NextConfig>;

export type NextConfigInput = NextConfig | NextConfigFactory;

export type NextConfigPlugin = (config: NextConfig) => NextConfigInput | Promise<NextConfigInput>;

export interface ShopConfig {
  agent: {
    isEnabled: boolean;
  };
  analytics: {
    shopify: {
      consent: {
        isEnabled: boolean;
        mode: NonNullable<ConsentConfig["mode"]>;
      };
      isEnabled: boolean;
    };
    speedInsights: {
      isEnabled: boolean;
    };
    vercel: {
      isEnabled: boolean;
    };
  };
  auth: {
    isEnabled: boolean;
  };
  botid: {
    checkLevel: NonNullable<
      NonNullable<
        Parameters<typeof initBotId>[0]["protect"][number]["advancedOptions"]
      >["checkLevel"]
    >;
    isEnabled: boolean;
  };
  cart: {
    orderNote: {
      isEnabled: boolean;
    };
  };
  localization: CommerceLocale & {
    locale: string;
  };
  pdp: {
    bundles: {
      isEnabled: boolean;
    };
    buyWithShop: {
      isEnabled: boolean;
    };
    complementaryProducts: {
      isEnabled: boolean;
    };
    quantityPicker: {
      isEnabled: boolean;
    };
    relatedProducts: {
      isEnabled: boolean;
    };
  };
  redirects: {
    shopifyNotFound: {
      isEnabled: boolean;
    };
  };
  search: {
    isEnabled: boolean;
  };
  shopify: {
    events: {
      isEnabled: boolean;
    };
    webhooks: {
      isEnabled: boolean;
    };
    webmcp: {
      isEnabled: boolean;
    };
  };
  site: {
    description: string;
    name: string;
    url: string;
  };
}
