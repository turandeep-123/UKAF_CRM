import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Allows deal documents up to 20 MB to be uploaded through a server action.
    serverActions: { bodySizeLimit: "20mb" },
  },
};

export default nextConfig;
