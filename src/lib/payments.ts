export type ExternalCheckout = {
  provider: "stripe" | "shopify";
  url: string;
};

export type PaymentSnapshot = {
  provider: string;
  status: string;
  note: string;
};

type CheckoutInput = {
  orderPublicId: string;
  amountCents: number;
  currency: "usd";
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
};

/**
 * Return `{ url }` from a Stripe Checkout Session to send the shopper to pay.
 * While this returns null, checkout saves the order and does not charge a card.
 * Missing STRIPE_SECRET_KEY is expected and must not throw.
 */
export async function createStripeCheckoutSession(input: CheckoutInput): Promise<{ url: string } | null> {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  void input;
  return null;
}

/**
 * Return `{ url }` from a Shopify draft-order invoice to send the shopper to pay.
 * While this returns null, checkout saves the order and does not charge a card.
 */
export async function createShopifyDraftOrder(input: CheckoutInput): Promise<{ url: string } | null> {
  if (!process.env.SHOPIFY_STORE_DOMAIN || !process.env.SHOPIFY_ADMIN_TOKEN) return null;
  void input;
  return null;
}

export async function startExternalPayment(input: CheckoutInput): Promise<ExternalCheckout | null> {
  const stripe = await createStripeCheckoutSession(input);
  if (stripe?.url) return { provider: "stripe", url: stripe.url };
  const shopify = await createShopifyDraftOrder(input);
  if (shopify?.url) return { provider: "shopify", url: shopify.url };
  return null;
}

export function describePayment(): PaymentSnapshot {
  if (process.env.STRIPE_SECRET_KEY) {
    return {
      provider: "stripe",
      status: "awaiting_integration",
      note: "No card was charged. This is a saved order request. A Stripe key is on the server, but card checkout is not connected yet.",
    };
  }
  if (process.env.SHOPIFY_STORE_DOMAIN && process.env.SHOPIFY_ADMIN_TOKEN) {
    return {
      provider: "shopify",
      status: "awaiting_integration",
      note: "No card was charged. This is a saved order request. Shopify credentials are on the server, but checkout is not connected yet.",
    };
  }
  return {
    provider: "none",
    status: "not_collected",
    note: "No card was charged. This is a saved order request until payments are connected.",
  };
}
