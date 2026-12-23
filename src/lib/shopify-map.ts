import type { ShopCart, ShopCartLine, ShopImage, ShopProductDetail, ShopProductSummary, ShopVariant } from "./types";

type Money = { amount?: string | null; currencyCode?: string | null } | null | undefined;

export function moneyToCents(value: Money) {
  const amount = Number(value?.amount ?? 0);
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function currencyCode(value: Money, fallback = "USD") {
  return value?.currencyCode?.trim() || fallback;
}

export function inferCategory(input: { title: string; handle: string; tags?: string[] | null; productType?: string | null }) {
  const hay = `${input.title} ${input.handle} ${input.productType ?? ""} ${(input.tags ?? []).join(" ")}`.toLowerCase();
  if (/(lil[’']|mini |youth|onesie|kids)/.test(hay)) return "kids";
  if (/(hoodie|crewneck|crew |sweatshirt)/.test(hay)) return "hoodies";
  if (/(^|[\s-])(cap|hat|headwear)([\s-]|$)/.test(hay)) return "headwear";
  if (/(legging|sports bra|yoga|biker short|swimsuit|bikini|active)/.test(hay)) return "active";
  if (/(jogger|pant|short|bottom|trunk|sock)/.test(hay)) return "bottoms";
  if (/(tee|t-shirt|shirt|tank)/.test(hay)) return "tees";
  return "accessories";
}

function imageOf(node: { url?: string | null; altText?: string | null } | null | undefined, fallbackAlt: string): ShopImage | null {
  if (!node?.url) return null;
  return { url: node.url, alt: node.altText?.trim() || fallbackAlt };
}

type CardNode = {
  id: string;
  handle: string;
  title: string;
  availableForSale?: boolean | null;
  productType?: string | null;
  tags?: string[] | null;
  featuredImage?: { url?: string | null; altText?: string | null } | null;
  priceRange?: { minVariantPrice?: Money; maxVariantPrice?: Money } | null;
  compareAtPriceRange?: { minVariantPrice?: Money; maxVariantPrice?: Money } | null;
};

export function mapProductSummary(node: CardNode, featuredHandles: Set<string> = new Set()): ShopProductSummary {
  const minPriceCents = moneyToCents(node.priceRange?.minVariantPrice);
  const maxPriceCents = moneyToCents(node.priceRange?.maxVariantPrice) || minPriceCents;
  const compare = moneyToCents(node.compareAtPriceRange?.minVariantPrice);
  return {
    id: node.id,
    slug: node.handle,
    name: node.title,
    category: inferCategory(node),
    image: node.featuredImage?.url || "",
    imageAlt: node.featuredImage?.altText?.trim() || node.title,
    featured: featuredHandles.has(node.handle),
    availableForSale: Boolean(node.availableForSale),
    minPriceCents,
    maxPriceCents,
    compareAtPriceCents: compare > minPriceCents ? compare : null,
    currencyCode: currencyCode(node.priceRange?.minVariantPrice),
  };
}

type DetailNode = CardNode & {
  description?: string | null;
  descriptionHtml?: string | null;
  options?: Array<{ name: string; values: string[] }> | null;
  images?: { edges?: Array<{ node?: { url?: string | null; altText?: string | null } | null }> } | null;
  variants?: {
    edges?: Array<{
      node?: {
        id: string;
        title: string;
        availableForSale?: boolean | null;
        selectedOptions?: Array<{ name: string; value: string }> | null;
        price?: Money;
        compareAtPrice?: Money;
        image?: { url?: string | null; altText?: string | null } | null;
      } | null;
    }>;
  } | null;
};

export function mapProductDetail(node: DetailNode, featuredHandles: Set<string> = new Set()): ShopProductDetail {
  const summary = mapProductSummary(node, featuredHandles);
  const images = (node.images?.edges ?? [])
    .map((edge) => imageOf(edge.node, node.title))
    .filter((image): image is ShopImage => Boolean(image));
  if (images.length === 0 && summary.image) images.push({ url: summary.image, alt: summary.imageAlt });
  const variants: ShopVariant[] = (node.variants?.edges ?? [])
    .map((edge) => edge.node)
    .filter((variant): variant is NonNullable<typeof variant> => Boolean(variant))
    .map((variant) => {
      const priceCents = moneyToCents(variant.price);
      const compare = moneyToCents(variant.compareAtPrice);
      return {
        id: variant.id,
        title: variant.title,
        availableForSale: Boolean(variant.availableForSale),
        selectedOptions: variant.selectedOptions ?? [],
        priceCents,
        compareAtPriceCents: compare > priceCents ? compare : null,
        currencyCode: currencyCode(variant.price, summary.currencyCode),
        image: imageOf(variant.image, node.title),
      };
    });
  return {
    ...summary,
    description: node.description?.trim() || "",
    descriptionHtml: node.descriptionHtml?.trim() || "",
    images,
    options: (node.options ?? []).filter((option) => option.name && option.values?.length),
    variants,
  };
}

type CartNode = {
  id: string;
  checkoutUrl?: string | null;
  totalQuantity?: number | null;
  cost?: { subtotalAmount?: Money; totalAmount?: Money } | null;
  lines?: {
    edges?: Array<{
      node?: {
        id: string;
        quantity?: number | null;
        cost?: { totalAmount?: Money } | null;
        merchandise?: {
          id?: string;
          title?: string;
          availableForSale?: boolean | null;
          selectedOptions?: Array<{ name: string; value: string }> | null;
          image?: { url?: string | null; altText?: string | null } | null;
          price?: Money;
          product?: { handle?: string; title?: string; featuredImage?: { url?: string | null; altText?: string | null } | null } | null;
        } | null;
      } | null;
    }>;
  } | null;
};

export function emptyShopCart(): ShopCart {
  return {
    id: null,
    checkoutUrl: null,
    items: [],
    count: 0,
    subtotalCents: 0,
    currencyCode: "USD",
    configured: false,
  };
}

export function mapCart(node: CartNode | null | undefined, configured = true): ShopCart {
  if (!node?.id) return { ...emptyShopCart(), configured };
  const items: ShopCartLine[] = (node.lines?.edges ?? [])
    .map((edge) => edge.node)
    .filter((line): line is NonNullable<typeof line> => Boolean(line?.id && line.merchandise?.id))
    .map((line) => {
      const merchandise = line.merchandise!;
      const product = merchandise.product;
      const image = merchandise.image?.url || product?.featuredImage?.url || "";
      return {
        lineId: line.id,
        merchandiseId: merchandise.id!,
        qty: Number(line.quantity ?? 0),
        priceCents: moneyToCents(merchandise.price),
        lineTotalCents: moneyToCents(line.cost?.totalAmount) || moneyToCents(merchandise.price) * Number(line.quantity ?? 0),
        currencyCode: currencyCode(merchandise.price, currencyCode(node.cost?.subtotalAmount)),
        name: product?.title || merchandise.title || "Merchandise",
        slug: product?.handle || "",
        image,
        imageAlt: merchandise.image?.altText?.trim() || product?.featuredImage?.altText?.trim() || product?.title || "Merchandise",
        variantTitle: merchandise.title || "",
        selectedOptions: merchandise.selectedOptions ?? [],
        availableForSale: Boolean(merchandise.availableForSale),
      };
    });
  return {
    id: node.id,
    checkoutUrl: node.checkoutUrl || null,
    items,
    count: Number(node.totalQuantity ?? items.reduce((sum, item) => sum + item.qty, 0)),
    subtotalCents: moneyToCents(node.cost?.subtotalAmount),
    currencyCode: currencyCode(node.cost?.subtotalAmount),
    configured,
  };
}
