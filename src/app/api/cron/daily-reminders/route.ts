import "server-only";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { env } from "~/env.js";
import { sendEmail } from "~/lib/email";
import { generateQuestionnaireToken, QUESTIONNAIRE_TTL_MS } from "~/lib/auth/token";
import { renderTemplate } from "~/lib/email/templates/QuestionnaireReminder";

export async function POST(request: Request) {
  // CRON_SECRET guard (AC: 2)
  const secret = request.headers.get("x-cron-secret");
  if (secret !== env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let sent = 0;
  let skipped = 0;

  try {
    // Fetch pending reminders (AC: 1, 3)
    const pendingTokens = await db.questionnaireToken.findMany({
      where: { usedAt: null },
      include: {
        request: {
          select: { id: true, employeeName: true, dueDate: true },
        },
      },
    });

    // Load settings (AC: 5)
    const settings = await db.settings.findFirst();
    const frequencyDays = settings?.reminderFrequencyDays ?? 1;

    // Frequency filtering cutoff
    const recentCutoff = new Date(Date.now() - frequencyDays * 24 * 60 * 60 * 1000);

    // Batch: fetch all recent reminder logs for pending request IDs in one query
    const requestIds: string[] = pendingTokens.map(
      (t: { request: { id: string } }) => t.request.id,
    );
    const recentLogs: Array<{ requestId: string }> = await db.reminderLog.findMany({
      where: {
        requestId: { in: requestIds },
        sentAt: { gte: recentCutoff },
      },
      select: { requestId: true },
    });
    const recentlySentSet = new Set(recentLogs.map((l) => l.requestId));

    // Batch: fetch all manager accounts for pending tokens in one query
     
    const managerIds: string[] = [
      ...new Set(pendingTokens.map((t: { managerId: string }) => t.managerId) as string[]),
    ];
    const managers: Array<{ id: string; username: string; email: string | null }> =
      await db.userAccount.findMany({
        where: { id: { in: managerIds } },
        select: { id: true, username: true, email: true },
      });
    const managerMap = new Map(managers.map((m) => [m.id, m]));

    for (const token of pendingTokens) {
      try {
        // Check if recent reminder was sent (AC: 5)
        if (recentlySentSet.has(token.request.id)) {
          skipped++;
          continue;
        }

        // Manager email lookup (AC: 1)
        const manager = managerMap.get(token.managerId);

        if (!manager?.email) {
          skipped++;
          continue;
        }

        // Generate fresh token
        const expiresAtMs = Date.now() + QUESTIONNAIRE_TTL_MS;
        const freshToken = generateQuestionnaireToken(token.requestId, token.managerId, expiresAtMs);

        await db.questionnaireToken.create({
          data: {
            token: freshToken,
            requestId: token.requestId,
            managerId: token.managerId,
            expiresAt: new Date(expiresAtMs),
          },
        });

        // Send reminder email (AC: 1)
        const questionnaireUrl = `${env.AUTH_URL ?? "http://localhost:3000"}/questionnaire/${freshToken}`;
        const { html, text } = await renderTemplate({
          employeeName: token.request.employeeName,
          questionnaireUrl,
          dueDate: token.request.dueDate
            ? new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(token.request.dueDate)
            : "Non définie",
        });

        await sendEmail({
          to: manager.email,
          subject: `Rappel : questionnaire en attente pour ${token.request.employeeName}`,
          html,
          text,
        });

        // Log the reminder
        await db.reminderLog.create({
          data: { requestId: token.request.id },
        });

        sent++;
      } catch (error) {
        console.error(`Error processing reminder for request ${token.request.id}:`, error);
        skipped++;
      }
    }

    // Return response (AC: 4)
    return NextResponse.json({ sent, skipped }, { status: 200 });
  } catch (error) {
    console.error("Catastrophic failure in daily reminders cron:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
