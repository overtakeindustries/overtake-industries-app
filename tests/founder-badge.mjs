import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";

register(
  `data:text/javascript,${encodeURIComponent(`
    export async function resolve(specifier, context, nextResolve) {
      if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\\.[a-zA-Z0-9]+$/.test(specifier)) {
        try {
          return await nextResolve(specifier + ".ts", context);
        } catch {
          return nextResolve(specifier, context);
        }
      }
      return nextResolve(specifier, context);
    }
  `)}`,
  pathToFileURL("./"),
);

const {
  FOUNDER_ARIA_LABEL,
  FOUNDER_BADGE_LABEL,
  FOUNDER_ESTABLISHED,
  FOUNDER_TITLE,
  founderBadgePresentation,
  founderTreatment,
  isFounderAuthor,
  isFounderRecord,
  memberInitials,
  profilePayloadHasFounderSpoof,
} = await import("../src/lib/founder.ts");
const { parseProfile } = await import("../src/lib/validate.ts");

const previousAdminEmails = process.env.ADMIN_EMAILS;
process.env.ADMIN_EMAILS = "overtakeindustry@gmail.com";

assert.equal(isFounderRecord({ email: "overtakeindustry@gmail.com" }), true);
assert.equal(isFounderRecord({ email: "OverTakeIndustry@gmail.com" }), true);
assert.equal(isFounderRecord({ email: "member@overtake.test" }), false);
assert.equal(isFounderRecord({ email: "staff@overtake.test", staffRole: "admin" }), false);
assert.equal(isFounderRecord({ email: "editor@overtake.test", staffRole: "editor" }), false);
assert.equal(isFounderRecord({ email: "member@overtake.test", staffRole: "owner" }), true);
assert.equal(isFounderRecord({ email: "member@overtake.test", role: "owner" }), true);
assert.equal(isFounderRecord({ email: null, staffRole: null }), false);

assert.equal(isFounderAuthor({ isFounder: true, role: null }), true);
assert.equal(isFounderAuthor({ isFounder: false, role: "owner" }), true);
assert.equal(isFounderAuthor({ isFounder: false, role: "admin" }), false);
assert.equal(isFounderAuthor({ isFounder: false, role: null }), false);
assert.equal(isFounderAuthor(null), false);

const founderView = founderTreatment({ isFounder: true });
assert.equal(founderView.showBadge, true);
assert.equal(founderView.goldAvatarRing, true);
assert.equal(founderView.showProfileTitle, true);
assert.equal(founderView.ariaLabel, "Founder & CEO of Overtake Industries");
assert.equal(founderView.title, "Founder & CEO, Overtake Industries");
assert.equal(founderView.established, "Est. May 1, 2025");

const memberView = founderTreatment({ isFounder: false, role: "admin" });
assert.equal(memberView.showBadge, false);
assert.equal(memberView.goldAvatarRing, false);
assert.equal(memberView.showProfileTitle, false);

const regular = founderBadgePresentation("regular");
assert.equal(regular.label, "FOUNDER");
assert.equal(regular.ariaLabel, FOUNDER_ARIA_LABEL);
assert.equal(regular.title, FOUNDER_ARIA_LABEL);
assert.match(regular.className, /founder-badge-regular/);

const compact = founderBadgePresentation("compact");
assert.equal(compact.label, FOUNDER_BADGE_LABEL);
assert.match(compact.className, /founder-badge-compact/);
assert.equal(FOUNDER_TITLE, "Founder & CEO, Overtake Industries");
assert.equal(FOUNDER_ESTABLISHED, "Est. May 1, 2025");

assert.equal(memberInitials("Gregory Winston"), "GW");
assert.equal(memberInitials("OTI"), "OT");

const spoofAttempt = {
  displayName: "Night Driver",
  username: "night_driver",
  bio: "High desert nights.",
  instagram: "",
  tiktok: "",
  youtube: "",
  website: "",
  profilePublic: true,
  isFounder: true,
  is_founder: true,
  founder: true,
  role: "owner",
  staffRole: "owner",
  staff_role: "owner",
  affiliationBadge: "angel",
  affiliation_badge: "angel",
};
assert.equal(profilePayloadHasFounderSpoof(spoofAttempt), true);
assert.equal(profilePayloadHasFounderSpoof({ displayName: "Night Driver", username: "night_driver" }), false);

const parsed = parseProfile(spoofAttempt);
assert.equal(parsed.ok, true);
if (parsed.ok) {
  assert.equal("isFounder" in parsed, false);
  assert.equal("role" in parsed, false);
  assert.equal("staffRole" in parsed, false);
  assert.equal("founder" in parsed, false);
  assert.equal(parsed.displayName, "Night Driver");
  assert.equal(parsed.username, "night_driver");
}

const ownerUsername = parseProfile(
  {
    displayName: "Gregory Winston",
    username: "overtake",
    bio: "",
    profilePublic: true,
    isFounder: true,
    role: "owner",
  },
  { isOwner: true },
);
assert.equal(ownerUsername.ok, true);
if (ownerUsername.ok) {
  assert.equal("isFounder" in ownerUsername, false);
}

if (previousAdminEmails == null) delete process.env.ADMIN_EMAILS;
else process.env.ADMIN_EMAILS = previousAdminEmails;

console.log("founder badge tests passed");
