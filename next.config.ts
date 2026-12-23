import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3", "pg", "qrcode"],
  poweredByHeader: false,
  images: { unoptimized: true },
  experimental: {
    authInterrupts: true,
  },
};

export default nextConfig;
