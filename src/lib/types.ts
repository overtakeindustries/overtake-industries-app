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
  username: string | null;
  displayName: string;
  createdAt: string;
  rsvpCount: number;
  orderCount: number;
  isFounder: boolean;
  affiliationBadge: AffiliationBadge | null;
};

export type MatchedSponsorshipMember = {
  id: number;
  email: string;
  username: string | null;
  displayName: string;
  isFounder: boolean;
  affiliationBadge: AffiliationBadge | null;
};

export type AdminOverview = {
  accounts: number;
  publishedEvents: number;
  rsvps: number;
  waitlists: number;
  subscribers: number;
  inquiries: number;
  vendorApplications: number;
  sponsorshipApplications: number;
};

export type SponsorshipTier = "ambassador" | "product" | "event";

export type SponsorshipStatus = "pending" | "reviewing" | "approved" | "declined";

export type SponsorshipApplication = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  tier: SponsorshipTier;
  instagram: string | null;
  tiktok: string | null;
  youtube: string | null;
  location: string;
  details: string;
  pitch: string;
  conductAgreed: boolean;
  status: SponsorshipStatus;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
  matchedMember: MatchedSponsorshipMember | null;
  defaultAffiliationBadge: AffiliationBadge;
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

export type AffiliationBadge = "angel" | "ambassador" | "sponsored" | "partner" | "media" | "crew" | "staff";

export type StaffRole = "owner" | "admin" | "editor";

export type StaffPermission =
  | "dashboard"
  | "events"
  | "content"
  | "inquiries"
  | "subscribers"
  | "customers"
  | "reviews"
  | "restock"
  | "security"
  | "backup"
  | "spotlight"
  | "media"
  | "staff"
  | "settings"
  | "moderation";

export type UserProfile = {
  id: number;
  name: string;
  email: string;
  username: string | null;
  displayName: string;
  bio: string;
  avatarImageId: number | null;
  instagram: string | null;
  tiktok: string | null;
  youtube: string | null;
  website: string | null;
  profilePublic: boolean;
  notifyEvents: boolean;
  notifyProducts: boolean;
  acceptsDms: boolean;
  communityMuted: boolean;
  isFounder: boolean;
  affiliationBadge: AffiliationBadge | null;
};

export type PublicMemberProfile = {
  username: string;
  displayName: string;
  bio: string;
  avatarImageId: number | null;
  instagram: string | null;
  tiktok: string | null;
  youtube: string | null;
  website: string | null;
  vehicles: GarageVehicle[];
  acceptsDms: boolean;
  isFounder: boolean;
  affiliationBadge: AffiliationBadge | null;
};

export type CommunityRole = "owner" | "admin" | "staff";

export type CommunityAuthor = {
  displayName: string;
  username: string | null;
  profilePublic: boolean;
  avatarImageId: number | null;
  role: CommunityRole | null;
  isFounder: boolean;
  affiliationBadge: AffiliationBadge | null;
};

export type LoungeReply = {
  id: number;
  postId: number;
  body: string;
  createdAt: string;
  author: CommunityAuthor;
  mine: boolean;
};

export type LoungePost = {
  id: number;
  body: string;
  imageId: number | null;
  createdAt: string;
  author: CommunityAuthor;
  mine: boolean;
  replies: LoungeReply[];
};

export type LoungeFeed = {
  posts: LoungePost[];
  nextBefore: number | null;
};

export type CommunityComment = {
  id: number;
  targetKind: "garage" | "spotlight";
  targetId: number;
  body: string;
  createdAt: string;
  author: CommunityAuthor;
  mine: boolean;
};

export type DmBlock = {
  username: string | null;
  displayName: string;
  createdAt: string;
};

export type DmInboxItem = {
  threadId: number;
  other: CommunityAuthor;
  lastBody: string;
  lastAt: string;
  unreadCount: number;
};

export type DmMessage = {
  id: number;
  threadId: number;
  body: string;
  createdAt: string;
  mine: boolean;
  readAt: string | null;
};

export type DmThreadView = {
  threadId: number;
  other: CommunityAuthor;
  messages: DmMessage[];
  canSend: boolean;
  blocked: boolean;
};

export type CommunityReport = {
  id: number;
  reporterName: string;
  targetKind: "lounge_post" | "lounge_reply" | "comment" | "dm_thread";
  targetId: number;
  reason: string;
  details: string | null;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
  preview: string;
};

export type ModerationItem = {
  id: number;
  kind: "lounge_post" | "lounge_reply" | "comment";
  body: string;
  createdAt: string;
  authorName: string;
  authorId: number;
  muted: boolean;
};

export type MutedMember = {
  userId: number;
  displayName: string;
  username: string | null;
  email: string;
};

export type NsfwFilterEvent = {
  id: number;
  userId: number;
  authorName: string;
  username: string | null;
  surface: "lounge_post" | "lounge_reply" | "comment" | "dm" | "profile";
  snippet: string;
  matchKind: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
  muted: boolean;
  attemptCount: number;
};

export type GarageLog = {
  id: number;
  vehicleId: number;
  title: string;
  body: string;
  loggedAt: string;
  createdAt: string;
};

export type GarageVehicle = {
  id: number;
  userId: number;
  year: number | null;
  make: string;
  model: string;
  trim: string | null;
  horsepower: number | null;
  specs: string | null;
  modifications: string | null;
  photoIds: number[];
  logs: GarageLog[];
  createdAt: string;
  updatedAt: string;
};

export type BuildSubmissionStatus = "pending" | "approved" | "declined" | "unpublished";

export type BuildSubmission = {
  id: number;
  userId: number | null;
  ownerName: string;
  instagram: string | null;
  year: number | null;
  make: string;
  model: string;
  horsepower: number | null;
  engineMods: string;
  suspension: string;
  wheelsTires: string;
  buildStory: string;
  futurePlans: string;
  featuredDate: string | null;
  publishingPermission: boolean;
  status: BuildSubmissionStatus;
  adminNote: string | null;
  photoIds: number[];
  createdAt: string;
  updatedAt: string;
  author: CommunityAuthor | null;
};

export type MediaItem = {
  id: number;
  kind: "photo" | "video";
  title: string;
  caption: string | null;
  imageId: number | null;
  videoUrl: string | null;
  published: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StaffAccount = {
  userId: number;
  name: string;
  email: string;
  role: StaffRole;
  createdAt: string;
};

export type FeatureFlag = {
  key: string;
  label: string;
  enabled: boolean;
};

export type AnalyticsSettings = {
  gaMeasurementId: string;
  gaEnabled: boolean;
  metaPixelId: string;
  metaEnabled: boolean;
};
