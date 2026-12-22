import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/AddToCart";
import { categoryLabel } from "@/lib/categories";
import { getProductBySlug } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return pageMetadata({
      title: "Shop",
      description: "Shop Overtake Industries streetwear and automotive lifestyle gear.",
      path: `/shop/${slug}`,
    });
  }
  return pageMetadata({
    title: product.name,
    description: product.description.split(" • ")[0] || `${product.name} from Overtake Industries.`,
    path: `/shop/${product.slug}`,
    image: product.image,
  });
}

function Description({ text }: { text: string }) {
  const [lead, ...points] = text.split(" • ").map((part) => part.trim()).filter(Boolean);
  return (
    <div className="mt-8 border-t border-white/10 pt-6">
      <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">Details</h2>
      {lead ? <p className="mt-3 text-sm leading-relaxed text-white/80">{lead}</p> : null}
      {points.length > 0 ? (
        <ul className="mt-3 space-y-1.5 text-sm text-white/75">
          {points.map((point) => (
            <li key={point} className="flex gap-2">
              <span className="text-accent-bright" aria-hidden="true">▸</span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  return (
    <div className="md:mx-auto md:grid md:max-w-6xl md:grid-cols-2 md:gap-10 md:px-5 md:py-8">
      <div className="flex h-[30vh] min-h-[210px] items-center justify-center bg-[#2a2a2a] md:h-auto md:min-h-[70vh] md:border md:border-white/10">
        <img src={product.image} alt={product.name} className="h-full w-full object-contain" />
      </div>
      <div className="px-5 pb-8 pt-5 md:px-0 md:py-0">
        <Link href={`/shop?category=${product.category}`} className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/50">
          {categoryLabel(product.category)}
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold leading-tight">{product.name}</h1>
        <AddToCart variants={product.variants} />
        <a href={product.sourceUrl} className="btn btn-ghost btn-full mt-3" target="_blank" rel="noreferrer">
          Buy on the live shop
        </a>
        <p className="mt-3 text-sm leading-relaxed text-white/60">
          Adding to the bag here saves an order request. No card is charged in this app.
        </p>
        <Description text={product.description} />
      </div>
    </div>
  );
}
