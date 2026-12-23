import "server-only";

import { decodeProductHandle } from "./shopify-handles";
import { mapCart, mapProductDetail, mapProductSummary } from "./shopify-map";
import {
  CART_CREATE_MUTATION,
  CART_LINES_ADD_MUTATION,
  CART_LINES_REMOVE_MUTATION,
  CART_LINES_UPDATE_MUTATION,
  CART_QUERY,
  FEATURED_COLLECTION_QUERY,
  PRODUCT_BY_HANDLE_QUERY,
  PRODUCT_RECOMMENDATIONS_QUERY,
  PRODUCTS_QUERY,
} from "./shopify-queries";
import type { ShopCart, ShopProductDetail, ShopProductSummary } from "./types";

const FEATURED_COLLECTION_HANDLE = "frontpage";
const CATALOG_REVALIDATE_SECONDS = 60;

export class ShopifyError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ShopifyError";
    this.status = status;
  }
}

type GraphQlResponse<T> = {
  data?: T;
  errors?: Array<{ message?: string }>;
};

export function shopifyConfig() {
  const domain = (process.env.SHOPIFY_STORE_DOMAIN || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
  const token = (process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN || "").trim();
  const version = (process.env.SHOPIFY_STOREFRONT_API_VERSION || "2025-01").trim() || "2025-01";
  return { domain, token, version, configured: Boolean(domain && token) };
}

export function isShopifyConfigured() {
  return shopifyConfig().configured;
}

function endpoint() {
  const { domain, version } = shopifyConfig();
  return `https://${domain}/api/${version}/graphql.json`;
}

async function storefrontFetch<T>(query: string, variables: Record<string, unknown> | undefined, revalidate: number | false) {
  const { token, configured } = shopifyConfig();
  if (!configured) throw new ShopifyError(503, "The shop is not connected yet.");
  const response = await fetch(endpoint(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": token,
    },
    body: JSON.stringify({ query, variables }),
    ...(revalidate === false ? { cache: "no-store" as const } : { next: { revalidate } }),
  });
  if (!response.ok) {
    throw new ShopifyError(502, "Could not reach the OTI shop.");
  }
  const payload = (await response.json()) as GraphQlResponse<T>;
  if (payload.errors?.length) {
    throw new ShopifyError(502, payload.errors[0]?.message || "The shop returned an error.");
  }
  if (!payload.data) throw new ShopifyError(502, "The shop returned an empty response.");
  return payload.data;
}

function userErrors(errors: Array<{ message?: string | null }> | null | undefined) {
  const message = errors?.map((error) => error.message).filter(Boolean).join(" ") || "";
  if (message) throw new ShopifyError(400, message);
}

async function featuredHandles() {
  try {
    const data = await storefrontFetch<{
      collection?: { products?: { edges?: Array<{ node?: { handle?: string } | null }> } | null } | null;
    }>(FEATURED_COLLECTION_QUERY, { handle: FEATURED_COLLECTION_HANDLE }, CATALOG_REVALIDATE_SECONDS);
    return new Set((data.collection?.products?.edges ?? []).map((edge) => edge.node?.handle).filter((handle): handle is string => Boolean(handle)));
  } catch {
    return new Set<string>();
  }
}

export async function listShopifyProducts(): Promise<ShopProductSummary[]> {
  const featured = await featuredHandles();
  const products: ShopProductSummary[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 10; page += 1) {
    type ProductPage = {
      products?: {
        pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
        edges?: Array<{ node?: Parameters<typeof mapProductSummary>[0] | null }>;
      };
    };
    const data: ProductPage = await storefrontFetch<ProductPage>(PRODUCTS_QUERY, { cursor }, CATALOG_REVALIDATE_SECONDS);
    for (const edge of data.products?.edges ?? []) {
      if (edge.node?.handle) products.push(mapProductSummary(edge.node, featured));
    }
    if (!data.products?.pageInfo?.hasNextPage) break;
    cursor = data.products.pageInfo.endCursor ?? null;
    if (!cursor) break;
  }
  return products;
}

export async function listFeaturedShopifyProducts(): Promise<ShopProductSummary[]> {
  const featured = await featuredHandles();
  if (featured.size > 0) {
    const data = await storefrontFetch<{
      collection?: { products?: { edges?: Array<{ node?: Parameters<typeof mapProductSummary>[0] | null }> } | null } | null;
    }>(FEATURED_COLLECTION_QUERY, { handle: FEATURED_COLLECTION_HANDLE }, CATALOG_REVALIDATE_SECONDS);
    const products = (data.collection?.products?.edges ?? [])
      .map((edge) => edge.node)
      .filter((node): node is Parameters<typeof mapProductSummary>[0] => Boolean(node?.handle))
      .map((node) => mapProductSummary(node, featured));
    if (products.length > 0) return products;
  }
  const all = await listShopifyProducts();
  return all.filter((product) => product.availableForSale).slice(0, 8);
}

export async function getShopifyProductByHandle(rawHandle: string): Promise<ShopProductDetail | null> {
  const handle = decodeProductHandle(rawHandle);
  if (!handle) return null;
  const featured = await featuredHandles();
  const data = await storefrontFetch<{ product?: Parameters<typeof mapProductDetail>[0] | null }>(
    PRODUCT_BY_HANDLE_QUERY,
    { handle },
    CATALOG_REVALIDATE_SECONDS,
  );
  if (!data.product?.handle) return null;
  return mapProductDetail(data.product, featured);
}

export async function listShopifyRecommendations(productId: string, excludeHandle: string): Promise<ShopProductSummary[]> {
  const featured = await featuredHandles();
  try {
    const data = await storefrontFetch<{
      productRecommendations?: Array<Parameters<typeof mapProductSummary>[0] | null> | null;
    }>(PRODUCT_RECOMMENDATIONS_QUERY, { productId }, CATALOG_REVALIDATE_SECONDS);
    const recommended = (data.productRecommendations ?? [])
      .filter((node): node is Parameters<typeof mapProductSummary>[0] => Boolean(node?.handle))
      .map((node) => mapProductSummary(node, featured))
      .filter((product) => product.slug !== excludeHandle);
    if (recommended.length > 0) return recommended.slice(0, 8);
  } catch {
    // Fall through to other live products.
  }
  const all = await listShopifyProducts();
  return all.filter((product) => product.slug !== excludeHandle).slice(0, 8);
}

export async function getShopifyCart(cartId: string | null | undefined): Promise<ShopCart> {
  if (!isShopifyConfigured()) return mapCart(null, false);
  if (!cartId) return mapCart(null, true);
  try {
    const data = await storefrontFetch<{ cart?: Parameters<typeof mapCart>[0] }>(CART_QUERY, { id: cartId }, false);
    return mapCart(data.cart, true);
  } catch {
    return mapCart(null, true);
  }
}

async function mutateCart(query: string, variables: Record<string, unknown>, key: "cartCreate" | "cartLinesAdd" | "cartLinesUpdate" | "cartLinesRemove") {
  const data = await storefrontFetch<Record<string, { cart?: Parameters<typeof mapCart>[0]; userErrors?: Array<{ message?: string | null }> }>>(
    query,
    variables,
    false,
  );
  const payload = data[key];
  userErrors(payload?.userErrors);
  if (!payload?.cart?.id) throw new ShopifyError(502, "Could not update the bag.");
  return mapCart(payload.cart, true);
}

export async function createShopifyCart(merchandiseId?: string, qty = 1) {
  const input = merchandiseId ? { lines: [{ merchandiseId, quantity: qty }] } : {};
  return mutateCart(CART_CREATE_MUTATION, { input }, "cartCreate");
}

export async function addShopifyCartLines(cartId: string, merchandiseId: string, qty: number) {
  return mutateCart(CART_LINES_ADD_MUTATION, { cartId, lines: [{ merchandiseId, quantity: qty }] }, "cartLinesAdd");
}

export async function updateShopifyCartLine(cartId: string, lineId: string, qty: number) {
  return mutateCart(CART_LINES_UPDATE_MUTATION, { cartId, lines: [{ id: lineId, quantity: qty }] }, "cartLinesUpdate");
}

export async function removeShopifyCartLine(cartId: string, lineId: string) {
  return mutateCart(CART_LINES_REMOVE_MUTATION, { cartId, lineIds: [lineId] }, "cartLinesRemove");
}
