import "server-only";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { env } from "~/env.js";
import { isDemoMode } from "~/lib/demo";
import { resetDemoData } from "~/server/demo/seed-demo";

/**
 * Réinitialise les données de la démo publique.
 * Appelée chaque nuit par Vercel Cron (voir vercel.json), qui envoie
 * l'en-tête « Authorization: Bearer <CRON_SECRET> ».
 * Ne fait rien hors mode démo.
 */
export async function GET(request: Request) {
  if (!isDemoMode()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const summary = await resetDemoData(db);
  return NextResponse.json({ ok: true, ...summary });
}
