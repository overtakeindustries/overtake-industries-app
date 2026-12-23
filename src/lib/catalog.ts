import "server-only";

import { getProductBySlug, listProducts } from "./db";
import { decodeProductHandle } from "./shopify-handles";
import {
  getShopifyProductByHandle,
  isShopifyConfigured,
  listFeaturedShopifyProducts,
  listShopifyProducts,
  listShopifyRecommendations,
} from "./shopify";
import type { ProductDetail, ProductSummary, ShopProductDetail, ShopProductSummary } from "./types";

function fromLocalSummary(product: ProductSummary): ShopProductSummary {
  return {
    id: String(product.id),
    slug: product.slug,
    name: product.name,
    category: product.category,
    image: product.image,
    imageAlt: product.name,
    featured: product.featured,
    availableForSale: true,
    minPriceCents: product.minPriceCents,
    maxPriceCents: product.maxPriceCents,
    compareAtPriceCents: null,
    currencyCode: "USD",
  };
}

function fromLocalDetail(product: ProductDetail): ShopProductDetail {
  const prices = product.variants.map((variant) => variant.priceCents);
  const minPriceCents = prices.length ? Math.min(...prices) : 0;
  const maxPriceCents = prices.length ? Math.max(...prices) : 0;
  const optionNames = [
    product.variants.some((variant) => variant.color) ? "Color" : null,
    product.variants.some((variant) => variant.size) ? product.variants.find((variant) => variant.sizeName)?.sizeName || "Size" : null,
  ].filter((name): name is string => Boolean(name));
  return {
    id: String(product.id),
    slug: product.slug,
    name: product.name,
    category: product.category,
    image: product.image,
    imageAlt: product.name,
    featured: false,
    availableForSale: product.variants.length > 0,
    minPriceCents,
    maxPriceCents,
    compareAtPriceCents: null,
    currencyCode: "USD",
    description: product.description,
    descriptionHtml: "",
    images: product.image ? [{ url: product.image, alt: product.name }] : [],
    options: optionNames.map((name) => ({
      name,
      values: [
        ...new Set(
          product.variants
            .map((variant) => (name === "Color" ? variant.color : variant.size))
            .filter((value): value is string => Boolean(value)),
        ),
      ],
    })),
    variants: product.variants.map((variant) => ({
      id: String(variant.id),
      title: [variant.color, variant.size].filter(Boolean).join(" / ") || "Default",
      availableForSale: true,
      selectedOptions: [
        variant.color ? { name: "Color", value: variant.color } : null,
        variant.size ? { name: variant.sizeName || "Size", value: variant.size } : null,
      ].filter((option): option is { name: string; value: string } => Boolean(option)),
      priceCents: variant.priceCents,
      compareAtPriceCents: null,
      currencyCode: "USD",
      image: product.image ? { url: product.image, alt: product.name } : null,
    })),
  };
}

export async function listShopProducts(): Promise<ShopProductSummary[]> {
  if (isShopifyConfigured()) return listShopifyProducts();
  return (await listProducts()).map(fromLocalSummary);
}

export async function listFeaturedShopProducts(): Promise<ShopProductSummary[]> {
  if (isShopifyConfigured()) return listFeaturedShopifyProducts();
  return (await listProducts()).filter((product) => product.featured).map(fromLocalSummary);
}

export async function getShopProduct(handle: string): Promise<ShopProductDetail | null> {
  const decoded = decodeProductHandle(handle);
  if (isShopifyConfigured()) return getShopifyProductByHandle(decoded);
  const product = (await getProductBySlug(decoded)) ?? (await getProductBySlug(handle));
  return product ? fromLocalDetail(product) : null;
}

export async function listRelatedShopProducts(product: ShopProductDetail): Promise<ShopProductSummary[]> {
  if (isShopifyConfigured()) return listShopifyRecommendations(product.id, product.slug);
  const all = await listShopProducts();
  return all.filter((entry) => entry.slug !== product.slug && entry.category === product.category).slice(0, 8);
}
