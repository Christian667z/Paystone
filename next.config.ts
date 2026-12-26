import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Le dossier parent contient d'autres lockfiles : on fixe explicitement la racine du projet.
  outputFileTracingRoot: path.resolve(__dirname),
  // Permet de lancer un build de vérification dans un dossier séparé (ex. « .next-verify »)
  // sans entrer en conflit avec le dossier « .next » utilisé par « pnpm dev ».
  distDir: process.env.PAYSTONE_DIST_DIR?.trim() || ".next",
};

export default nextConfig;
