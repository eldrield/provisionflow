import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
  resolve: {
    alias: {
      "~": path.resolve(__dirname, "./src"),
      // Le client Prisma est généré dans ./generated/prisma (voir schema.prisma)
      "@prisma/client": path.resolve(__dirname, "./generated/prisma"),
    },
  },
});
