import { LIVE_SHOP_URL } from "@/lib/brand";

export function LiveShopLink({
  className = "font-bold text-white underline",
  children = "live OTI shop",
}: {
  className?: string;
  children?: string;
}) {
  return (
    <a href={LIVE_SHOP_URL} className={className} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}
