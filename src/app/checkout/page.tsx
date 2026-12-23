import { redirect } from "next/navigation";
import { getViewer } from "@/lib/identity";

export default async function CheckoutPage() {
  const { cart } = await getViewer();
  if (cart.checkoutUrl && cart.items.length > 0) redirect(cart.checkoutUrl);
  redirect("/cart");
}
