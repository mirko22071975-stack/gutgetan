import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
];

const root = import.meta.dirname;

const nextConfig: NextConfig = {
  turbopack: { root },
  outputFileTracingRoot: root,
  // Migrationen werden zur Laufzeit gelesen und müssen im Standalone-Build enthalten sein.
  outputFileTracingIncludes: { "/**": ["./db/migrations/*.sql"] },
  // Native/WASM-Pakete nicht bündeln, sondern zur Laufzeit aus node_modules laden.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  poweredByHeader: false,
  output: "standalone",
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
