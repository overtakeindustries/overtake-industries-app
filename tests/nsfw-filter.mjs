import assert from "node:assert/strict";
import { detectNsfw, isNsfwContent, NSFW_BLOCK_ERROR } from "../src/lib/nsfw-filter.ts";

assert.equal(
  NSFW_BLOCK_ERROR,
  "NSFW or explicit sexual content is not allowed under the OTI Community Guidelines. Please edit this and try again.",
);

const blocked = [
  "This post is porn.",
  "Check out this pornography link",
  "nudes please",
  "send nudes",
  "Looking for a blowjob after the meet",
  "p0rn dump",
  "pr0n folder",
  "poooorn",
  "p.o.r.n",
  "p o r n",
  "p-o-r-n",
  "n.u.d.e.s",
  "s e n d   n u d e s",
  "onlyfans.com/someone",
  "https://www.pornhub.com/view",
  "visit xvideos.com tonight",
  "chaturbate stream",
  "xxx video",
  "dick pic please",
  "Want to have sex after cars and coffee",
  "h3ntai stash",
];

const allowed = [
  "classic",
  "chassis",
  "camshaft",
  "cockpit",
  "transmission",
  "blowoff",
  "stroker",
  "boost",
  "exhaust",
  "pass",
  "assessment",
  "hello",
  "title",
  "scraper",
  "The classic Challenger has a clean chassis and a healthy camshaft.",
  "Cockpit shots from the night meet, then a transmission check.",
  "Blowoff valve is loud, stroker motor is happy, boost is coming on.",
  "Exhaust note is perfect. Pass the torque wrench.",
  "Assessment of the dyno sheet looks good. Hello from the paddock.",
  "Title of the build log is ready. The scraper is for the old gasket.",
  "Who is rolling to the next meet?",
  "Clean Challenger.",
  "That stance is dialed.",
  "You pulling up Saturday?",
  "High desert nights.",
  "Intake and exhaust, coilovers, 20 inch wheels.",
  "Analysis of the suspension setup.",
  "Passenger seat is in. Cocktail of mods coming next.",
  "Essex trip for parts this weekend.",
];

for (const sample of blocked) {
  const result = detectNsfw(sample);
  assert.equal(result.blocked, true, `expected NSFW block for: ${sample}`);
  assert.equal(isNsfwContent(sample), true, `expected isNsfwContent for: ${sample}`);
}

for (const sample of allowed) {
  const result = detectNsfw(sample);
  assert.equal(result.blocked, false, `expected automotive/community phrase to pass: ${sample} (${result.blocked ? result.match : ""})`);
  assert.equal(isNsfwContent(sample), false, `expected isNsfwContent false for: ${sample}`);
}

assert.equal(detectNsfw("").blocked, false);
assert.equal(detectNsfw("   ").blocked, false);
assert.equal(detectNsfw(null).blocked, false);

console.log("nsfw filter tests passed");
