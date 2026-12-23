export function decodeProductHandle(raw: string) {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function encodeProductHandle(handle: string) {
  return encodeURIComponent(decodeProductHandle(handle));
}

export function shopProductPath(handle: string) {
  return `/shop/${encodeProductHandle(handle)}`;
}

export function shopProductUrl(base: string, handle: string) {
  return `${base.replace(/\/+$/, "")}${shopProductPath(handle)}`;
}
