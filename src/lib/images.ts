const MAX_DATA_URL = 1_400_000;

function decodeDataUrl(value: string) {
  const match = value.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  try {
    return { mime: match[1].toLowerCase(), bytes: Buffer.from(match[2].replace(/\s+/g, ""), "base64") };
  } catch {
    return null;
  }
}

function sniff(bytes: Buffer) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "image/gif";
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function flyerOk(flyer: string) {
  if (!flyer) return true;
  if (flyer.startsWith("/") && !flyer.startsWith("//") && !flyer.includes("..") && flyer.length <= 300) return true;
  if (/^https?:\/\//i.test(flyer) && flyer.length <= 500) return true;
  if (!/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(flyer) || flyer.length > MAX_DATA_URL) return false;
  const decoded = decodeDataUrl(flyer);
  if (!decoded || decoded.bytes.length < 24 || decoded.bytes.length > 1_000_000) return false;
  return Boolean(sniff(decoded.bytes));
}

export function galleryImageOk(image: string) {
  return flyerOk(image) && image.startsWith("data:image/");
}
