export const NSFW_BLOCK_ERROR =
  "NSFW or explicit sexual content is not allowed under the OTI Community Guidelines. Please edit this and try again.";

export type NsfwMatchKind = "term" | "phrase" | "url" | "solicitation";

export type NsfwDetection =
  | { blocked: false }
  | { blocked: true; kind: NsfwMatchKind; match: string };

const LEET_MAP: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
  "@": "a",
  $: "s",
  "!": "i",
  "|": "i",
};

const HOMOGLYPH_MAP: Record<string, string> = {
  а: "a",
  е: "e",
  о: "o",
  р: "p",
  с: "c",
  у: "y",
  х: "x",
  і: "i",
  ё: "e",
  ɑ: "a",
  ο: "o",
  ρ: "p",
};

const AUTOMOTIVE_AND_EVERYDAY_ALLOWLIST = new Set([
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
  "scrape",
  "scraped",
  "scraping",
  "assume",
  "assumption",
  "class",
  "classes",
  "classiccar",
  "grass",
  "bass",
  "passat",
  "passenger",
  "compass",
  "passion",
  "passport",
  "cocktail",
  "peacock",
  "shuttlecock",
  "hancock",
  "analysis",
  "analyze",
  "analyst",
  "canal",
  "essex",
  "sussex",
  "middlesex",
  "sextant",
  "button",
  "butter",
  "document",
  "accumulate",
  "circumstance",
  "therapist",
  "therapy",
  "shitake",
  "shiitake",
  "dickinson",
  "hitchcock",
  "cocktail",
  "assess",
  "asset",
  "assets",
  "assignment",
  "assist",
  "assistant",
  "associate",
  "association",
  "basement",
  "embassy",
  "ambassador",
  "cassette",
  "massachusetts",
  "harass",
  "harassment",
  "crankshaft",
  "driveshaft",
  "shaft",
  "blowby",
  "blow",
  "blown",
  "stroke",
  "strokes",
  "sextet",
  "sussex",
  "titleist",
  "scrapper",
  "scrapyard",
]);

const BLOCKED_TERMS = [
  "porn",
  "porno",
  "pornography",
  "pornographic",
  "pron",
  "pr0n",
  "xxx",
  "nsfwgif",
  "nude",
  "nudes",
  "nudity",
  "nakedpic",
  "nakedpics",
  "boobs",
  "boobies",
  "tits",
  "titties",
  "titty",
  "nipple",
  "nipples",
  "penis",
  "vagina",
  "vulva",
  "clitoris",
  "dildo",
  "dildos",
  "vibrator",
  "fleshlight",
  "blowjob",
  "blowjobs",
  "handjob",
  "handjobs",
  "rimjob",
  "deepthroat",
  "cumshot",
  "cumshots",
  "creampie",
  "facials",
  "orgasm",
  "orgasms",
  "orgy",
  "orgies",
  "threesome",
  "foursome",
  "gangbang",
  "bukkake",
  "hentai",
  "rule34",
  "milf",
  "gilf",
  "dilf",
  "slut",
  "sluts",
  "whore",
  "whores",
  "hooker",
  "hookers",
  "prostitue",
  "prostitute",
  "prostitutes",
  "prostitution",
  "escortservice",
  "onlyfans",
  "fansly",
  "chaturbate",
  "pornhub",
  "xvideos",
  "xhamster",
  "xnxx",
  "redtube",
  "youporn",
  "brazzers",
  "spankbang",
  "stripchat",
  "motherless",
  "nhentai",
  "hanime",
  "camgirl",
  "camboy",
  "camwhore",
  "sexting",
  "sext",
  "sexchat",
  "cybersex",
  "phonesex",
  "bdsm",
  "bondage",
  "fetishporn",
  "upskirt",
  "downblouse",
  "revengeporn",
  "childporn",
  "lolicon",
  "shotacon",
  "incest",
  "bestiality",
  "zoophilia",
  "rape",
  "raping",
  "rapist",
  "molest",
  "molester",
  "pedophile",
  "pedophilia",
  "paedo",
  "paedophile",
  "cunt",
  "cunts",
  "twat",
  "twats",
  "pussy",
  "pussies",
  "cock",
  "cocks",
  "dickpic",
  "dickpics",
  "jizz",
  "jizzed",
  "semen",
  "ejaculate",
  "ejaculation",
  "masturbate",
  "masturbating",
  "masturbation",
  "fisting",
  "felching",
  "squirting",
  "strapon",
  "pegging",
  "bukake",
  "ahegao",
  "futanari",
  "yaoihentai",
  "playboyplus",
  "bangbros",
  "realitykings",
  "naughtyamerica",
  "adultfriendfinder",
  "ashleymadison",
  "hookupsex",
  "sexvideo",
  "sexvideos",
  "sex tape",
  "sextape",
  "pornsite",
  "pornsites",
  "camshow",
  "livecamgirl",
  "nudeswap",
  "tradernudes",
];

const BLOCKED_TERM_SET = new Set(BLOCKED_TERMS.map((term) => term.replace(/\s+/g, "")));

const BLOCKED_PHRASES = [
  "blow job",
  "blow jobs",
  "hand job",
  "hand jobs",
  "rim job",
  "dick pic",
  "dick pics",
  "nude pic",
  "nude pics",
  "naked pic",
  "naked pics",
  "send nudes",
  "send nude",
  "send me nudes",
  "send me nude",
  "nudes please",
  "nude please",
  "want nudes",
  "trade nudes",
  "sex chat",
  "cyber sex",
  "phone sex",
  "cam girl",
  "cam boy",
  "only fans",
  "porn hub",
  "x videos",
  "x hamster",
  "rule 34",
  "sex tape",
  "sex video",
  "sex videos",
  "adult video",
  "adult videos",
  "adult film",
  "adult films",
  "hook up for sex",
  "looking for sex",
  "want to have sex",
  "lets have sex",
  "let's have sex",
  "dtf tonight",
  "down to fuck",
  "fuck me",
  "suck my",
  "suck dick",
  "suck cock",
  "eat pussy",
  "sit on my",
  "show me your tits",
  "show me your boobs",
  "show tits",
  "show pussy",
  "show cock",
  "child porn",
  "revenge porn",
  "escort service",
  "happy ending massage",
];

const SOLICITATION_PHRASES = [
  "send nudes",
  "send nude",
  "send me nudes",
  "send me nude pics",
  "nudes please",
  "trade nudes",
  "want nudes",
  "looking for sex",
  "hook up for sex",
  "want to have sex",
  "lets have sex",
  "let's have sex",
  "down to fuck",
  "dtf tonight",
  "onlyfans.com",
  "fansly.com",
];

const ADULT_DOMAINS = [
  "pornhub.com",
  "pornhub.org",
  "xvideos.com",
  "xvideos.es",
  "xhamster.com",
  "xhamster.desi",
  "xnxx.com",
  "xnxx.tv",
  "onlyfans.com",
  "fansly.com",
  "chaturbate.com",
  "stripchat.com",
  "brazzers.com",
  "redtube.com",
  "youporn.com",
  "spankbang.com",
  "motherless.com",
  "rule34.xxx",
  "rule34.paheal.net",
  "nhentai.net",
  "hanime.tv",
  "missav.com",
  "javhd.com",
  "bangbros.com",
  "realitykings.com",
  "naughtyamerica.com",
  "adultfriendfinder.com",
  "ashleymadison.com",
  "livejasmin.com",
  "myfreecams.com",
  "camsoda.com",
  "bongacams.com",
  "chaturbate.eu",
  "onlyfans.net",
  "fanvue.com",
  "manyvids.com",
  "clips4sale.com",
  "iwantclips.com",
  "porntrex.com",
  "hqporner.com",
  "eporner.com",
  "tnaflix.com",
  "youjizz.com",
  "tube8.com",
  "xtube.com",
  "beeg.com",
  "porn.com",
  "sex.com",
  "xxx.com",
];

const ADULT_DOMAIN_SET = new Set(ADULT_DOMAINS);
const ADULT_SITE_NAMES = new Set(
  ADULT_DOMAINS.map((domain) => domain.split(".")[0]).filter((name) => name.length >= 4),
);

const URL_PATTERN = /(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:\/[^\s]*)?/gi;

function mapChars(value: string) {
  let output = "";
  for (const char of value) {
    output += HOMOGLYPH_MAP[char] ?? LEET_MAP[char] ?? char;
  }
  return output;
}

function collapseRepeats(value: string) {
  return value.replace(/(.)\1{2,}/g, "$1");
}

function lettersOnly(value: string) {
  return value.replace(/[^a-z]/g, "");
}

export function normalizeNsfwText(input: string) {
  const lowered = input.normalize("NFKC").toLowerCase();
  return mapChars(lowered);
}

function rawToken(token: string) {
  return lettersOnly(mapChars(token.normalize("NFKC").toLowerCase()));
}

function cleanToken(token: string) {
  return collapseRepeats(rawToken(token));
}

function tokenize(normalized: string) {
  return normalized
    .split(/[^a-z0-9]+/g)
    .map((token) => cleanToken(token))
    .filter(Boolean);
}

function tokenizeRaw(normalized: string) {
  return normalized
    .split(/[^a-z0-9]+/g)
    .map((token) => rawToken(token))
    .filter(Boolean);
}

function spacedNormalized(normalized: string) {
  return tokenize(normalized).join(" ");
}

function isAllowlisted(token: string) {
  return AUTOMOTIVE_AND_EVERYDAY_ALLOWLIST.has(token);
}

function phraseMatch(haystack: string, phrase: string) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(haystack);
}

function hostnameBlocked(hostname: string) {
  const host = hostname.replace(/^\.+|\.+$/g, "").toLowerCase();
  if (!host) return false;
  if (ADULT_DOMAIN_SET.has(host)) return true;
  for (const domain of ADULT_DOMAIN_SET) {
    if (host === domain || host.endsWith(`.${domain}`)) return true;
  }
  const labels = host.split(".");
  return labels.some((label) => ADULT_SITE_NAMES.has(label) && label !== "sex");
}

function detectAdultUrl(original: string): NsfwDetection | null {
  const text = original.normalize("NFKC");
  URL_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = URL_PATTERN.exec(text))) {
    const hostname = match[1]?.toLowerCase() ?? "";
    if (hostnameBlocked(hostname)) {
      return { blocked: true, kind: "url", match: hostname };
    }
  }
  const compact = lettersOnly(normalizeNsfwText(original));
  for (const name of ADULT_SITE_NAMES) {
    if (name.length >= 6 && compact.includes(name)) {
      return { blocked: true, kind: "url", match: name };
    }
  }
  return null;
}

function joinedShortTokens(tokens: string[]) {
  const joined: string[] = [];
  let buffer = "";
  for (const token of tokens) {
    if (token.length > 0 && token.length <= 2) {
      buffer += token;
      continue;
    }
    if (buffer.length >= 3) joined.push(buffer);
    buffer = "";
  }
  if (buffer.length >= 3) joined.push(buffer);
  return joined;
}

function termBlocked(token: string) {
  if (!token || isAllowlisted(token)) return false;
  if (BLOCKED_TERM_SET.has(token)) return true;
  const squeezed = token.replace(/(.)\1+/g, "$1");
  if (squeezed !== token && !isAllowlisted(squeezed) && BLOCKED_TERM_SET.has(squeezed)) return true;
  return false;
}

export function detectNsfw(input: string | null | undefined): NsfwDetection {
  const original = String(input ?? "").trim();
  if (!original) return { blocked: false };

  const urlHit = detectAdultUrl(original);
  if (urlHit) return urlHit;

  const normalized = normalizeNsfwText(original);
  const depunctuated = normalized.replace(/[^a-z0-9\s]+/g, "");
  const tokens = tokenize(normalized);
  const depunctuatedTokens = tokenize(depunctuated);
  const rawTokens = [...tokenizeRaw(normalized), ...tokenizeRaw(depunctuated)];
  const spaced = `${spacedNormalized(normalized)} ${spacedNormalized(depunctuated)}`.trim();
  const compact = depunctuatedTokens.join("") || tokens.join("");

  for (const phrase of SOLICITATION_PHRASES) {
    if (phraseMatch(spaced, phrase) || phraseMatch(normalized, phrase)) {
      return { blocked: true, kind: "solicitation", match: phrase };
    }
  }

  for (const phrase of BLOCKED_PHRASES) {
    if (phraseMatch(spaced, phrase) || phraseMatch(normalized, phrase)) {
      return { blocked: true, kind: "phrase", match: phrase };
    }
  }

  for (const token of [...tokens, ...depunctuatedTokens, ...rawTokens]) {
    if (termBlocked(token)) return { blocked: true, kind: "term", match: token };
    if (isAllowlisted(token)) continue;
    for (const term of BLOCKED_TERM_SET) {
      if (term.length >= 6 && token.includes(term)) {
        return { blocked: true, kind: "term", match: term };
      }
    }
  }

  for (const joined of [...joinedShortTokens(tokens), ...joinedShortTokens(depunctuatedTokens)]) {
    if (termBlocked(joined) || ADULT_SITE_NAMES.has(joined)) {
      return { blocked: true, kind: "term", match: joined };
    }
    if (isAllowlisted(joined)) continue;
    for (const term of BLOCKED_TERM_SET) {
      if (term.length >= 5 && joined.includes(term)) {
        return { blocked: true, kind: "term", match: term };
      }
    }
    for (const phrase of SOLICITATION_PHRASES) {
      const compactPhrase = phrase.replace(/[^a-z]/g, "");
      if (compactPhrase.length >= 8 && joined.includes(compactPhrase)) {
        return { blocked: true, kind: "solicitation", match: phrase };
      }
    }
  }

  for (const term of BLOCKED_TERM_SET) {
    if (term.length >= 8 && compact.includes(term) && !isAllowlisted(term)) {
      return { blocked: true, kind: "term", match: term };
    }
  }

  return { blocked: false };
}

export function isNsfwContent(input: string | null | undefined) {
  return detectNsfw(input).blocked;
}

export function nsfwSnippet(input: string, max = 240) {
  const text = input.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}
