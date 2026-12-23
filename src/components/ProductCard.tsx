import Link from "next/link";
import { WishlistButton } from "@/components/WishlistButton";
import { categoryLabel } from "@/lib/categories";
import { priceRange } from "@/lib/format";
import { shopProductPath } from "@/lib/shopify-handles";
import type { ShopProductSummary } from "@/lib/types";

export function ProductCard({
  product,
  saved = false,
  loggedIn = false,
}: {
  product: ShopProductSummary;
  saved?: boolean;
  loggedIn?: boolean;
}) {
  return (
    <article className="group relative">
      <div className="absolute right-2 top-2 z-10">
        <WishlistButton
          handle={product.slug}
          productId={product.id}
          name={product.name}
          image={product.image}
          saved={saved}
          loggedIn={loggedIn}
          compact
        />
      </div>
      <Link href={shopProductPath(product.slug)} className="block">
        <div className="flex aspect-[4/5] items-center justify-center overflow-hidden border border-white/10 bg-[#2a2a2a]">
          <img
            src={product.image}
            alt={product.imageAlt || product.name}
            className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.03]"
          />
        </div>
        <div className="mt-2.5">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/45">{categoryLabel(product.category)}</p>
          <h3 className="mt-1 text-[15px] font-bold leading-snug">{product.name}</h3>
          <p className="mt-1 text-sm font-semibold">
            {priceRange(product.minPriceCents, product.maxPriceCents, product.currencyCode)}
            {product.compareAtPriceCents ? (
              <span className="ml-2 text-white/40 line-through">{priceRange(product.compareAtPriceCents, product.compareAtPriceCents, product.currencyCode)}</span>
            ) : null}
          </p>
          {!product.availableForSale ? <p className="mt-1 text-xs font-extrabold uppercase tracking-[0.12em] text-white/50">Sold out</p> : null}
        </div>
      </Link>
    </article>
  );
}
