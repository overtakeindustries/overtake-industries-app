export function money(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function priceRange(minCents: number, maxCents: number) {
  if (minCents === maxCents) return money(minCents);
  return `From ${money(minCents)}`;
}

export function variantLabel(variant: { color: string | null; size: string | null }) {
  const parts = [variant.color, variant.size].filter((part): part is string => Boolean(part));
  return parts.join(" / ") || "One style";
}

const pacific: Intl.DateTimeFormatOptions = { timeZone: "America/Los_Angeles" };

function pacificPart(iso: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { ...pacific, ...options }).format(new Date(iso));
}

export function eventParts(iso: string) {
  return {
    weekday: pacificPart(iso, { weekday: "short" }).toUpperCase(),
    month: pacificPart(iso, { month: "short" }).toUpperCase(),
    day: pacificPart(iso, { day: "numeric" }),
    year: pacificPart(iso, { year: "numeric" }),
    time: pacificPart(iso, { hour: "numeric", minute: "2-digit" }),
    full: pacificPart(iso, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }),
  };
}

export function paymentLabel(status: string) {
  switch (status) {
    case "not_collected":
      return "Order request · no charge";
    case "awaiting_integration":
      return "Payment connection still needs a developer step";
    case "awaiting_payment":
      return "Waiting for payment";
    case "paid":
      return "Paid";
    default:
      return "Payment pending";
  }
}

export function orderDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}
