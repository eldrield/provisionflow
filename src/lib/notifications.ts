import "server-only";

import { sendEmail } from "~/lib/email";

const frDateFormatter = new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" });
import { renderTemplate as renderNewRequest } from "~/lib/email/templates/NewRequest";
import { renderTemplate as renderBadgeConfigured } from "~/lib/email/templates/BadgeConfigured";
import { renderTemplate as renderRequestComplete } from "~/lib/email/templates/RequestComplete";
import { renderTemplate as renderAssetUnresolved } from "~/lib/email/templates/AssetUnresolved";
import { Role } from "~/server/db";
import type { PrismaClient } from "@prisma/client";

export type NotificationEvent =
  | "request.created"
  | "badge.configured"
  | "request.completed"
  | "asset.unresolved";

export interface NotificationPayload {
  request?: {
    id: string;
    employeeName: string;
    employeeDepartment: string;
    type: string;
    priority: string;
    dueDate: Date | null;
    createdById: string;
    createdBy?: { id: string; username: string; email?: string | null };
  };
  assetTag?: string;
  prisma: PrismaClient;
}

export async function dispatch(
  event: NotificationEvent,
  payload: NotificationPayload,
): Promise<void> {
  try {
    switch (event) {
      case "request.created":
        await handleRequestCreated(payload);
        break;
      case "badge.configured":
        await handleBadgeConfigured(payload);
        break;
      case "request.completed":
        await handleRequestCompleted(payload);
        break;
      case "asset.unresolved":
        await handleAssetUnresolved(payload);
        break;
      default:
        console.warn(`[notifications] Unknown event: ${String(event)}`);
    }
  } catch (error) {
    console.error(
      `[notifications] dispatch error for event "${event}":`,
      error,
    );
  }
}

async function handleRequestCreated(
  payload: NotificationPayload,
): Promise<void> {
  const { request, prisma } = payload;
  if (!request) return;

  const technicians = await prisma.userAccount.findMany({
    where: { role: Role.TECHNICIAN, isActive: true },
    select: { email: true, username: true },
  });

  const recipients = technicians.filter(
    (t): t is { email: string; username: string } =>
      typeof t.email === "string" && t.email.length > 0,
  );

  if (recipients.length === 0) return;

  const dueDateStr = request.dueDate
    ? frDateFormatter.format(new Date(request.dueDate))
    : "Non définie";

  const { html, text } = await renderNewRequest({
    employeeName: request.employeeName,
    requestType: request.type,
    department: request.employeeDepartment,
    dueDate: dueDateStr,
    priority: request.priority,
    requestId: request.id,
    createdBy: request.createdBy?.username ?? "RH",
  });

  await Promise.allSettled(
    recipients.map((t: { email: string }) =>
      sendEmail({
        to: t.email,
        subject: `Nouvelle demande assignée — ${request.employeeName}`,
        html,
        text,
      }),
    ),
  );
}

async function handleBadgeConfigured(
  payload: NotificationPayload,
): Promise<void> {
  const { request, prisma } = payload;
  if (!request) return;

  const hrUser = await prisma.userAccount.findUnique({
    where: { id: request.createdById },
    select: { email: true },
  });

  if (!hrUser?.email) return;

  const { html, text } = await renderBadgeConfigured({
    employeeName: request.employeeName,
  });

  await sendEmail({
    to: hrUser.email,
    subject: `Accès badge configuré — ${request.employeeName}`,
    html,
    text,
  });
}

async function handleRequestCompleted(
  payload: NotificationPayload,
): Promise<void> {
  const { request, prisma } = payload;
  if (!request) return;

  const hrUser = await prisma.userAccount.findUnique({
    where: { id: request.createdById },
    select: { email: true },
  });

  if (!hrUser?.email) return;

  const completedAt = frDateFormatter.format(new Date());

  const { html, text } = await renderRequestComplete({
    employeeName: request.employeeName,
    requestType: request.type,
    completedAt,
  });

  await sendEmail({
    to: hrUser.email,
    subject: `Demande clôturée — ${request.employeeName}`,
    html,
    text,
  });
}

async function handleAssetUnresolved(
  payload: NotificationPayload,
): Promise<void> {
  const { assetTag, prisma } = payload;
  if (!assetTag) return;

  // Find all ADMIN users with an email address
  const admins = await prisma.userAccount.findMany({
    where: { role: Role.ADMIN, isActive: true },
    select: { email: true },
  });

  const recipients = admins.filter(
    (a: { email?: string | null }): a is { email: string } =>
      typeof a.email === "string" && a.email.length > 0,
  );

  if (recipients.length === 0) return;

  const { html, text } = await renderAssetUnresolved({ assetTag });

  await Promise.allSettled(
    recipients.map((a: { email: string }) =>
      sendEmail({
        to: a.email,
        subject: `Actif non trouvé en inventaire — ${assetTag}`,
        html,
        text,
      }),
    ),
  );
}
