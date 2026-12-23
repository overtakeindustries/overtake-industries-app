export const CONTACT_CATEGORIES = [
  { id: "customer_support", label: "Customer Support" },
  { id: "merchandise", label: "Merchandise" },
  { id: "photography_bookings", label: "Photography Bookings" },
  { id: "events", label: "Events" },
  { id: "sponsorships", label: "Sponsorships" },
  { id: "partnerships", label: "Partnerships" },
  { id: "vendor_applications", label: "Vendor Applications" },
] as const;

export type ContactCategory = (typeof CONTACT_CATEGORIES)[number]["id"];

export function isContactCategory(value: string): value is ContactCategory {
  return CONTACT_CATEGORIES.some((category) => category.id === value);
}

export function contactCategoryLabel(id: string) {
  return CONTACT_CATEGORIES.find((category) => category.id === id)?.label ?? id;
}
