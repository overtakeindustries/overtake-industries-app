import assert from "node:assert/strict";
import {
  isPublicProfileUsername,
  isUsernameReserved,
  RESERVED_USERNAME_ERROR,
} from "../src/lib/reserved-usernames.ts";

const blockedExact = ["admin", "owner", "founder", "ceo", "oti", "overtakeindustries", "staff", "leadership"];
const blockedVariations = [
  "adm1n",
  "0wner",
  "f0under",
  "oti_official",
  "the_founder",
  "admin123",
  "real-ceo",
  "oti-founder",
  "the_owner",
  "overtake_ceo",
  "c3o",
  "oti_founder",
  "real_owner",
  "overtake-official",
];
const allowedNormal = [
  "speedfreak",
  "challenger_gt",
  "modesto_cars",
  "alex99",
  "tommy",
  "modesto",
  "speedhead",
  "david",
  "jennifer",
  "musclecar99",
];
const ownerAllowed = ["founder", "oti", "owner", "overtake", "ceo"];
const ownerBlockedRoutes = ["api", "login", "admin", "spotlight", "submit"];

assert.equal(RESERVED_USERNAME_ERROR, "That username is reserved. Please choose another username.");

for (const username of blockedExact) {
  assert.equal(isUsernameReserved(username), true, `expected blocked exact username: ${username}`);
}

for (const username of blockedVariations) {
  assert.equal(isUsernameReserved(username), true, `expected blocked variation: ${username}`);
}

for (const username of allowedNormal) {
  assert.equal(isUsernameReserved(username), false, `expected allowed username: ${username}`);
}

for (const username of ownerAllowed) {
  assert.equal(isUsernameReserved(username), true, `regular users cannot claim ${username}`);
  assert.equal(isUsernameReserved(username, { isOwner: true }), false, `owner should be allowed to claim ${username}`);
  assert.equal(isPublicProfileUsername(username), true, `${username} should work as a public profile slug`);
}

for (const username of ownerBlockedRoutes) {
  assert.equal(isUsernameReserved(username, { isOwner: true }), true, `owner should still be blocked from route username ${username}`);
}

console.log("reserved username tests passed");
