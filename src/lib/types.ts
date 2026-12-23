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

export type ShopImage = {
  url: string;
  alt: string;
};

export type ShopOption = {
  name: string;
  value: string;
};

export type ShopVariant = {
  id: string;
  title: string;
  availableForSale: boolean;
  selectedOptions: ShopOption[];
  priceCents: number;
  compareAtPriceCents: number | null;
  currencyCode: string;
  image: ShopImage | null;
};

export type ShopProductSummary = {
  id: string;
  slug: string;
  name: string;
  category: string;
  image: string;
  imageAlt: string;
  featured: boolean;
  availableForSale: boolean;
  minPriceCents: number;
  maxPriceCents: number;
  compareAtPriceCents: number | null;
  currencyCode: string;
};

export type ShopProductDetail = ShopProductSummary & {
  description: string;
  descriptionHtml: string;
  images: ShopImage[];
  options: Array<{ name: string; values: string[] }>;
  variants: ShopVariant[];
};

export type ShopCartLine = {
  lineId: string;
  merchandiseId: string;
  qty: number;
  priceCents: number;
  lineTotalCents: number;
  currencyCode: string;
  name: string;
  slug: string;
  image: string;
  imageAlt: string;
  variantTitle: string;
  selectedOptions: ShopOption[];
  availableForSale: boolean;
};

export type ShopCart = {
  id: string | null;
  checkoutUrl: string | null;
  items: ShopCartLine[];
  count: number;
  subtotalCents: number;
  currencyCode: string;
  configured: boolean;
};

export type ProductReview = {
  id: number;
  productHandle: string;
  productId: string | null;
  userId: number;
  authorName: string;
  rating: number;
  body: string;
  status: "approved" | "hidden";
  createdAt: string;
};

export type WishlistItem = {
  id: number;
  productHandle: string;
  productId: string | null;
  productName: string;
  image: string;
  createdAt: string;
};

export type BackInStockRequest = {
  id: number;
  productHandle: string;
  productId: string | null;
  variantId: string;
  variantTitle: string;
  email: string;
  userId: number | null;
  createdAt: string;
};

export type AdmissionType = "free" | "paid";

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
  published: boolean;
  capacity: number | null;
  admissionType: AdmissionType;
  gaPriceCents: number | null;
  vipPriceCents: number | null;
  gaLabel: string | null;
  vipLabel: string | null;
  vendorRegistrationOpen: boolean;
  rules: string | null;
  canceledAt: string | null;
  cancelMessage: string | null;
  goingCount: number;
  remainingSpots: number | null;
};

export type AdminEvent = EventItem & {
  interestedCount: number;
  waitlistCount: number;
  vendorCount: number;
  galleryCount: number;
  checkedInCount: number;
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
  published: boolean;
  capacity: number | null;
  admissionType: AdmissionType;
  gaPriceCents: number | null;
  vipPriceCents: number | null;
  gaLabel: string | null;
  vipLabel: string | null;
  vendorRegistrationOpen: boolean;
  rules: string | null;
};

export type RsvpStatus = "going" | "interested";

export type AdminAttendee = {
  userId: number;
  name: string;
  email: string;
  status: RsvpStatus;
  rsvpedAt: string;
  checkinToken: string | null;
  checkedInAt: string | null;
};

export type SavedRsvp = {
  status: RsvpStatus;
  event: EventItem;
  checkinToken: string | null;
  checkedInAt: string | null;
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

export type ContactSubmission = {
  id: number;
  name: string;
  email: string;
  category: string;
  message: string;
  createdAt: string;
  readAt: string | null;
  resolvedAt: string | null;
};

export type WaitlistEntry = {
  id: number;
  eventId: number;
  userId: number | null;
  name: string;
  email: string;
  createdAt: string;
};

export type VendorApplication = {
  id: number;
  eventId: number;
  name: string;
  email: string;
  businessName: string;
  phone: string | null;
  details: string;
  status: string;
  createdAt: string;
};

export type GalleryImage = {
  id: number;
  eventId: number;
  image: string;
  caption: string | null;
  createdAt: string;
};

export type AdminCustomer = {
  id: number;
  name: string;
  email: string;
  createdAt: string;
  rsvpCount: number;
  orderCount: number;
};

export type AdminOverview = {
  accounts: number;
  publishedEvents: number;
  rsvps: number;
  waitlists: number;
  subscribers: number;
  inquiries: number;
  vendorApplications: number;
};

export type CheckinPass = {
  token: string;
  eventTitle: string;
  eventSlug: string;
  attendeeName: string;
  checkedInAt: string | null;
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
