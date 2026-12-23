export const RESERVED_USERNAME_ERROR = "That username is reserved. Please choose another username.";
export const USERNAME_FORMAT_ERROR = "Use a username of 3–24 letters, numbers, or underscores.";

const USERNAME_SEPARATORS = /[_\-.\s]+/g;

const LEET_MAP: Record<string, string> = {
  "0": "o",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
  "@": "a",
  $: "s",
};

const ROUTING_RESERVED = [
  "account",
  "admin",
  "about",
  "api",
  "cart",
  "checkout",
  "community",
  "contact",
  "events",
  "faq",
  "garage",
  "login",
  "media",
  "messages",
  "lounge",
  "inbox",
  "privacy",
  "profile",
  "returns",
  "settings",
  "shipping",
  "shop",
  "signup",
  "spotlight",
  "submit",
  "terms",
] as const;

const IMPERSONATION_RESERVED = [
  "admin",
  "administrator",
  "sysadmin",
  "superadmin",
  "mod",
  "moderator",
  "root",
  "system",
  "security",
  "staff",
  "support",
  "helpdesk",
  "team",
  "official",
  "verified",
  "owner",
  "founder",
  "cofounder",
  "ceo",
  "coo",
  "cfo",
  "cto",
  "cmo",
  "president",
  "vicepresident",
  "vp",
  "director",
  "exec",
  "executive",
  "leader",
  "leadership",
  "boss",
  "chief",
  "chairman",
  "chairwoman",
  "head",
  "manager",
  "management",
  "partner",
  "managingpartner",
  "oti",
  "overtake",
  "overtakeindustries",
  "otiangels",
  "otimedia",
  "sfbs",
  "sfbsperformance",
] as const;

const FILLER_TOKENS = [
  "the",
  "real",
  "true",
  "actual",
  "only",
  "just",
  "og",
  "its",
  "im",
  "iam",
  "mr",
  "mrs",
  "ms",
  "dr",
  "ur",
  "my",
  "da",
  "official",
  "original",
] as const;

const ROUTING_SET = new Set<string>(ROUTING_RESERVED);
const IMPERSONATION_SET = new Set<string>(IMPERSONATION_RESERVED);
const ALL_RESERVED = [...new Set<string>([...ROUTING_RESERVED, ...IMPERSONATION_RESERVED])].sort((a, b) => b.length - a.length);
const SEGMENT_PIECES = [...new Set<string>([...ALL_RESERVED, ...FILLER_TOKENS])].sort((a, b) => b.length - a.length);

export type UsernameReserveOptions = {
  isOwner?: boolean;
};

function applyLeet(value: string, oneAs: "i" | "l") {
  let next = "";
  for (const char of value) {
    if (char === "1") next += oneAs;
    else next += LEET_MAP[char] ?? char;
  }
  return next;
}

function compactUsername(value: string) {
  return value.trim().toLowerCase().replace(USERNAME_SEPARATORS, "");
}

function usernameTokens(value: string) {
  return value
    .trim()
    .toLowerCase()
    .split(USERNAME_SEPARATORS)
    .filter(Boolean);
}

function leetVariants(value: string) {
  const lower = value.toLowerCase();
  return [...new Set([lower, applyLeet(lower, "i"), applyLeet(lower, "l")])];
}

function stripNumericAffixes(value: string) {
  return value.replace(/^\d+/, "").replace(/\d+$/, "");
}

function isDigitRun(value: string) {
  return /^\d+$/.test(value);
}

function matchesReservedTerm(value: string, reserved: Set<string>) {
  for (const variant of leetVariants(value)) {
    if (reserved.has(variant)) return true;
    const core = stripNumericAffixes(variant);
    if (core && reserved.has(core)) return true;
    for (const leetCore of leetVariants(core)) {
      if (leetCore && reserved.has(leetCore)) return true;
    }
  }
  return false;
}

function canSegment(value: string, reserved: Set<string>) {
  if (!value) return false;
  const reachable = Array.from({ length: value.length + 1 }, () => false);
  const usedReserved = Array.from({ length: value.length + 1 }, () => false);
  reachable[0] = true;

  for (let index = 0; index < value.length; index += 1) {
    if (!reachable[index]) continue;
    if (isDigitRun(value[index] ?? "")) {
      let end = index;
      while (end < value.length && isDigitRun(value[end] ?? "")) end += 1;
      reachable[end] = true;
      usedReserved[end] = usedReserved[end] || usedReserved[index];
    }
    for (const piece of SEGMENT_PIECES) {
      if (!value.startsWith(piece, index)) continue;
      const end = index + piece.length;
      reachable[end] = true;
      usedReserved[end] = usedReserved[end] || usedReserved[index] || reserved.has(piece);
    }
  }

  return Boolean(reachable[value.length] && usedReserved[value.length]);
}

function resemblesReserved(username: string, reserved: Set<string>) {
  const tokens = usernameTokens(username);
  if (tokens.some((token) => matchesReservedTerm(token, reserved))) return true;

  const compact = compactUsername(username);
  if (!compact) return false;
  if (matchesReservedTerm(compact, reserved)) return true;

  for (const variant of leetVariants(compact)) {
    if (canSegment(variant, reserved)) return true;
    const core = stripNumericAffixes(variant);
    if (core && core !== variant && canSegment(core, reserved)) return true;
    for (const leetCore of leetVariants(core)) {
      if (leetCore && canSegment(leetCore, reserved)) return true;
    }
  }

  return false;
}

export function isRoutingReservedUsername(username: string) {
  return resemblesReserved(username, ROUTING_SET);
}

export function isImpersonationReservedUsername(username: string) {
  return resemblesReserved(username, IMPERSONATION_SET);
}

export function isUsernameReserved(username: string, options: UsernameReserveOptions = {}) {
  if (!username.trim()) return false;
  if (isRoutingReservedUsername(username)) return true;
  if (options.isOwner) return false;
  return isImpersonationReservedUsername(username);
}

export function isPublicProfileUsername(username: string) {
  return /^[a-z0-9_]{3,24}$/.test(username.trim().toLowerCase());
}
