/**
 * Remplit la base avec les données fictives de la démo (Groupe Boréal).
 * ⚠️ VIDE la base cible. Exige DEMO_MODE="true" pour éviter tout accident.
 *
 * Utilisation : pnpm db:seed:demo
 */
import { PrismaClient } from "../generated/prisma/index.js";
import { resetDemoData } from "~/server/demo/seed-demo";

if (process.env.DEMO_MODE !== "true") {
  console.error('❌ Refusé : DEMO_MODE doit valoir "true" (ce script vide la base).');
  process.exit(1);
}

const prisma = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });

resetDemoData(prisma)
  .then((summary) => {
    console.log("✅ Données de démo créées :", summary);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
