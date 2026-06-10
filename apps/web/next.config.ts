import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@sap-agents/shared"],
  devIndicators: false
};

export default nextConfig;
