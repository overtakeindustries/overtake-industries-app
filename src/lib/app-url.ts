export function appBaseUrl(request?: Request) {
  const fromEnv = process.env.APP_BASE_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  if (request) {
    const url = new URL(request.url);
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const proto = forwardedProto || url.protocol.replace(":", "") || "http";
    const host = forwardedHost || request.headers.get("host") || url.host;
    if (host) return `${proto}://${host}`.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}
