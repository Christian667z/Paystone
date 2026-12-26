import path from "node:path";
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(process.env.PAYSTONE_HSTS === "1"
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Le dossier parent contient d'autres lockfiles : on fixe explicitement la racine du projet.
  outputFileTracingRoot: path.resolve(__dirname),
  // Permet de lancer un build de vérification dans un dossier séparé (ex. « .next-verify »)
  // sans entrer en conflit avec le dossier « .next » utilisé par « pnpm dev ».
  distDir: process.env.PAYSTONE_DIST_DIR?.trim() || ".next",
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }] },
    ];
  },
};

export default nextConfig;
