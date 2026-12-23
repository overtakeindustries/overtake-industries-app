import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import { ProductExtras } from "@/components/ProductExtras";
import { ProductPurchase } from "@/components/ProductPurchase";
import { ProductReviews } from "@/components/ProductReviews";
import { WishlistButton } from "@/components/WishlistButton";
import { categoryLabel } from "@/lib/categories";
import { getShopProduct, listRelatedShopProducts } from "@/lib/catalog";
import { isWishlisted, listApprovedReviews, wishlistHandles } from "@/lib/commerce";
import { getViewer } from "@/lib/identity";
import { pageMetadata } from "@/lib/seo";
import { decodeProductHandle, shopProductPath } from "@/lib/shopify-handles";
import { plainTextFromHtml, sanitizeProductHtml } from "@/lib/shopify-html";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getShopProduct(slug);
  if (!product) {
    return pageMetadata({
      title: "Shop",
      description: "Shop Overtake Industries streetwear and automotive lifestyle gear.",
      path: shopProductPath(decodeProductHandle(slug)),
    });
  }
  const description = product.description.split(" • ")[0] || plainTextFromHtml(product.descriptionHtml).slice(0, 160) || `${product.name} from Overtake Industries.`;
  return pageMetadata({
    title: product.name,
    description,
    path: shopProductPath(product.slug),
    image: product.image,
  });
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getShopProduct(slug);
  if (!product) notFound();
  const { user } = await getViewer();
  const [related, reviews, saved, savedHandles] = await Promise.all([
    listRelatedShopProducts(product),
    listApprovedReviews(product.slug),
    user ? isWishlisted(user.id, product.slug) : Promise.resolve(false),
    user ? wishlistHandles(user.id) : Promise.resolve(new Set<string>()),
  ]);
  const html = sanitizeProductHtml(product.descriptionHtml);
  const sizeValues = product.options.find((option) => /size|model/i.test(option.name))?.values ?? [];

  return (
    <div>
      <ProductPurchase
        product={product}
        header={
          <>
            <Link href={`/shop?category=${product.category}`} className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/50">
              {categoryLabel(product.category)}
            </Link>
            <h1 className="mt-2 text-3xl font-extrabold leading-tight">{product.name}</h1>
            <WishlistButton handle={product.slug} productId={product.id} name={product.name} image={product.image} saved={saved} loggedIn={Boolean(user)} />
          </>
        }
      >
        <div className="mt-8 border-t border-white/10 pt-6">
          <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">Details</h2>
          {html ? (
            <div className="product-html mt-3 text-sm leading-relaxed text-white/80" dangerouslySetInnerHTML={{ __html: html }} />
          ) : product.description ? (
            <p className="mt-3 text-sm leading-relaxed text-white/80">{product.description}</p>
          ) : (
            <p className="mt-3 text-sm text-white/60">No supplier description is published for this listing yet.</p>
          )}
        </div>
        <ProductExtras sizeValues={sizeValues} />
        <ProductReviews handle={product.slug} productId={product.id} reviews={reviews} loggedIn={Boolean(user)} />
      </ProductPurchase>
      {related.length > 0 ? (
        <section className="mx-auto max-w-6xl px-5 pb-12">
          <h2 className="text-2xl font-extrabold">Related merchandise</h2>
          <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-7 md:grid-cols-4">
            {related.map((entry) => (
              <ProductCard key={entry.slug} product={entry} saved={savedHandles.has(entry.slug)} loggedIn={Boolean(user)} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
