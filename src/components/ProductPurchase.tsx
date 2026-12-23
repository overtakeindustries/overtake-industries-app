"use client";

import { useMemo, useState, type ReactNode } from "react";
import { AddToCart } from "@/components/AddToCart";
import { ProductGallery } from "@/components/ProductGallery";
import type { ShopImage, ShopProductDetail } from "@/lib/types";

export function ProductPurchase({
  product,
  header,
  children,
}: {
  product: ShopProductDetail;
  header?: ReactNode;
  children?: ReactNode;
}) {
  const [variantImage, setVariantImage] = useState<ShopImage | null>(null);
  const images = useMemo(() => {
    if (!variantImage?.url) return product.images;
    const rest = product.images.filter((image) => image.url !== variantImage.url);
    return [variantImage, ...rest];
  }, [product.images, variantImage]);

  return (
    <div className="md:mx-auto md:grid md:max-w-6xl md:grid-cols-2 md:gap-10 md:px-5 md:py-8">
      <ProductGallery images={images} name={product.name} />
      <div className="px-5 pb-8 pt-5 md:px-0 md:py-0">
        {header}
        <AddToCart product={product} onVariantImage={setVariantImage} />
        {children}
      </div>
    </div>
  );
}
