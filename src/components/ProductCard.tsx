import Link from "next/link";
import { categoryLabel } from "@/lib/categories";
import { priceRange } from "@/lib/format";
import type { ProductSummary } from "@/lib/types";

export function ProductCard({ product }: { product: ProductSummary }) {
  return (
    <Link href={`/shop/${product.slug}`} className="group block">
      <div className="flex aspect-[4/5] items-center justify-center overflow-hidden border border-white/10 bg-[#2a2a2a]">
        <img
          src={product.image}
          alt={product.name}
          className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.03]"
        />
      </div>
      <div className="mt-2.5">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/45">{categoryLabel(product.category)}</p>
        <h3 className="mt-1 text-[15px] font-bold leading-snug">{product.name}</h3>
        <p className="mt-1 text-sm font-semibold">{priceRange(product.minPriceCents, product.maxPriceCents)}</p>
      </div>
    </Link>
  );
}
