const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "ul",
  "ol",
  "li",
  "strong",
  "em",
  "b",
  "i",
  "u",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "a",
  "span",
  "div",
  "blockquote",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
]);

const VOID_TAGS = new Set(["br"]);

function decodeEntities(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function safeHref(raw: string) {
  const href = decodeEntities(raw).trim();
  if (!href) return null;
  if (href.startsWith("/") && !href.startsWith("//") && !href.includes("\\")) return href;
  if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) return href;
  return null;
}

function sanitizeAttributes(tag: string, raw: string) {
  if (tag !== "a") return "";
  const match = raw.match(/\bhref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
  const href = match ? safeHref(match[2] ?? match[3] ?? match[4] ?? "") : null;
  if (!href) return "";
  const external = /^https?:\/\//i.test(href);
  return ` href="${href.replace(/"/g, "&quot;")}"${external ? ' target="_blank" rel="noreferrer"' : ""}`;
}

export function sanitizeProductHtml(html: string) {
  const input = String(html ?? "");
  if (!input.trim()) return "";
  const withoutDanger = input
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?(?:iframe|object|embed|form|input|button|textarea|select|link|meta|svg|math)[^>]*>/gi, "");

  return withoutDanger.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (full, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    const closing = full.startsWith("</");
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (closing) return VOID_TAGS.has(tag) ? "" : `</${tag}>`;
    if (VOID_TAGS.has(tag)) return `<${tag}>`;
    return `<${tag}${sanitizeAttributes(tag, rawAttrs)}>`;
  });
}

export function plainTextFromHtml(html: string) {
  return decodeEntities(String(html ?? "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}
