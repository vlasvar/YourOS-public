import type { NextConfig } from "next";

/** Legacy route names, kept alive as permanent redirects onto the glass screens. */
export const LEGACY_REDIRECTS = [
  { source: "/finance", destination: "/spending" },
  { source: "/bills", destination: "/obligations?tab=paid" },
  { source: "/budget", destination: "/browse/budget" },
  { source: "/browse/2027", destination: "/browse/budget" },
  { source: "/debt", destination: "/browse/debt" },
  { source: "/insurance", destination: "/browse/insurance" },
  { source: "/plans", destination: "/browse/goals" },
  { source: "/leases", destination: "/browse/leases" },
  { source: "/more", destination: "/browse" },
  { source: "/browse/attention", destination: "/browse" },
] as const;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async redirects() {
    return LEGACY_REDIRECTS.map((rule) => ({ ...rule, permanent: true }));
  },
};

export default nextConfig;
