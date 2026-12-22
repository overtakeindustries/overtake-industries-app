import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { listProducts } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Shop",
  description: "Shop Overtake Industries streetwear, headwear, and automotive lifestyle gear.",
  path: "/shop",
});

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const all = await listProducts();
  const known = CATEGORIES.find((item) => item.id === category);
  const invalid = Boolean(category) && !known;
  const products = known ? all.filter((product) => product.category === known.id) : invalid ? [] : all;
  const counts = new Map<string, number>();
  for (const product of all) counts.set(product.category, (counts.get(product.category) ?? 0) + 1);

  return (
    <div>
      <div className="mx-auto max-w-6xl px-5 pb-2 pt-8">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Merch</p>
        <h1 className="text-4xl font-extrabold">Shop</h1>
        <p className="mt-2 max-w-xl text-sm text-white/65">
          A selection of names, prices, and photos from the public Overtake Industries shop. Checkout here saves an order request and does not charge a card.{" "}
          <a href="https://overtakeindustries.store" className="font-bold text-white underline" target="_blank" rel="noreferrer">
            Buy on the live shop
          </a>
          .
        </p>
      </div>
      <div className="sticky top-[var(--header-h)] z-30 border-b border-white/10 bg-ink/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-3 pr-8">
          <Link href="/shop" className={`pill ${!category ? "pill-on" : ""}`} aria-current={!category ? "page" : undefined}>
            All {all.length}
          </Link>
          {CATEGORIES.map((item) => (
            <Link
              key={item.id}
              href={`/shop?category=${item.id}`}
              className={`pill ${known?.id === item.id ? "pill-on" : ""}`}
              aria-current={known?.id === item.id ? "page" : undefined}
            >
              {item.label} {counts.get(item.id) ?? 0}
            </Link>
          ))}
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-5 py-6">
        {products.length === 0 ? (
          <p className="text-white/70">{invalid ? "That category isn’t in the shop." : `Nothing in ${known ? categoryLabel(known.id) : "the shop"} yet.`}</p>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
