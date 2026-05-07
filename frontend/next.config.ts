import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  allowedDevOrigins: ["10.0.2.2", "10.0.2.2:3000"],
  images: {
    remotePatterns: [{ hostname: "images.igdb.com" }],
  },
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: "http://python-api:8000/api/auth/:path*",
      },
      {
        source: "/api/:path*",
        destination: "http://backend-node:4000/api/:path*",
      },
    ];
  },
};

export default nextConfig;
