export type PublicUser = {
  id: number;
  name: string;
  email: string;
};

export type ProductVariant = {
  id: number;
  color: string | null;
  size: string | null;
  sizeName: string | null;
  priceCents: number;
};

export type ProductSummary = {
  id: number;
  slug: string;
  name: string;
  category: string;
  image: string;
  featured: boolean;
  minPriceCents: number;
  maxPriceCents: number;
};

export type ProductDetail = {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  image: string;
  sourceUrl: string;
  variants: ProductVariant[];
};

export type CartLine = {
  itemId: number;
  variantId: number;
  qty: number;
  priceCents: number;
  color: string | null;
  size: string | null;
  name: string;
  slug: string;
  image: string;
};

export type CartSnapshot = {
  items: CartLine[];
  subtotalCents: number;
  count: number;
};

export type EventItem = {
  id: number;
  slug: string;
  title: string;
  summary: string;
  description: string;
  startsAt: string;
  endsAt: string | null;
  locationName: string;
  locationDetail: string;
  flyer: string;
  isSample: boolean;
  featured: boolean;
};

export type AdminEvent = EventItem & {
  goingCount: number;
  interestedCount: number;
};

export type EventInput = {
  title: string;
  summary: string;
  description: string;
  startsAt: string;
  endsAt: string | null;
  locationName: string;
  locationDetail: string;
  flyer: string;
  isSample: boolean;
  featured: boolean;
};

export type RsvpStatus = "going" | "interested";

export type AdminAttendee = {
  userId: number;
  name: string;
  email: string;
  status: RsvpStatus;
  rsvpedAt: string;
};

export type SavedRsvp = {
  status: RsvpStatus;
  event: EventItem;
};

export type DueEventReminder = {
  rsvpId: number;
  userId: number;
  eventId: number;
  name: string;
  email: string;
  slug: string;
  title: string;
  startsAt: string;
  locationName: string;
  locationDetail: string;
};

export type EventReminderStats = {
  due: number;
  reminded: number;
  optedOut: number;
};

export type EventNotificationSubscriber = {
  id: number;
  email: string;
  createdAt: string;
};

export type OrderItem = {
  productName: string;
  variantLabel: string;
  image: string | null;
  unitPriceCents: number;
  qty: number;
};

export type OrderDetail = {
  publicId: string;
  createdAt: string;
  status: string;
  paymentProvider: string;
  paymentStatus: string;
  paymentNote: string;
  subtotalCents: number;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  shipLine1: string;
  shipCity: string;
  shipState: string;
  shipZip: string;
  items: OrderItem[];
};

export type OrderSummary = {
  publicId: string;
  createdAt: string;
  subtotalCents: number;
  paymentStatus: string;
  paymentProvider: string;
  itemCount: number;
};

export type Owner = {
  userId: number | null;
  guestToken: string | null;
};

export type ContactInput = {
  name: string;
  email: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  zip: string;
};

export type PaymentSnapshot = {
  provider: string;
  status: string;
  note: string;
};
