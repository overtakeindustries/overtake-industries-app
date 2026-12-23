export function money(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

export function priceRange(minCents: number, maxCents: number, currency = "USD") {
  if (minCents === maxCents) return money(minCents, currency);
  return `From ${money(minCents, currency)}`;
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

export function communityWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return pacificPart(iso, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function rsvpWhen(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return pacificPart(iso, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

function pacificParts(iso: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    date: `${read("year")}-${read("month")}-${read("day")}`,
    time: `${read("hour")}:${read("minute")}`,
  };
}

export function isoToPacificInputs(iso: string) {
  return pacificParts(iso);
}

export function pacificLocalToIso(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const desired = Date.UTC(year, month - 1, day, hour, minute, 0);
  let instant = desired;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const shown = pacificParts(new Date(instant).toISOString());
    const [shownYear, shownMonth, shownDay] = shown.date.split("-").map(Number);
    const [shownHour, shownMinute] = shown.time.split(":").map(Number);
    const asIfUtc = Date.UTC(shownYear, shownMonth - 1, shownDay, shownHour, shownMinute, 0);
    const delta = desired - asIfUtc;
    if (delta === 0) return new Date(instant).toISOString();
    instant += delta;
  }
  return new Date(instant).toISOString();
}
