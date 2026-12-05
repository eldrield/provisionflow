/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import { fileURLToPath } from "node:url";
import "./src/env.js";

/** @type {import("next").NextConfig} */
const config = {
  typescript: {
    // Vérifie le code de l'application (sans les fichiers de test)
    tsconfigPath: "tsconfig.build.json",
  },
  async redirects() {
    return [
      {
        source: "/admin/catalogue",
        destination: "/admin/formulaires",
        permanent: true,
      },
      {
        source: "/admin/catalogue/templates/:path*",
        destination: "/admin/formulaires/templates/:path*",
        permanent: true,
      },
    ];
  },
  turbopack: {
    resolveAlias: {
      "@prisma/client": "./generated/prisma",
    },
  },
  webpack: (config) => {
    // fileURLToPath (et non .pathname) : gère les espaces dans le chemin du projet
    config.resolve.alias["@prisma/client"] = fileURLToPath(
      new URL("./generated/prisma", import.meta.url),
    );
    return config;
  },
};

export default config;
