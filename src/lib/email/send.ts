import "server-only";
import { env } from "~/env.js";
import { render } from "@react-email/render";
import React from "react";
import { sendViaResend } from "./resend";
import { sendViaSMTP } from "./nodemailer";
import { isDemoMode } from "~/lib/demo";

export interface EmailPayload {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
}

export async function renderEmailTemplate(
  template: React.ComponentType<Record<string, unknown>>,
  data?: Record<string, unknown>,
): Promise<{ html: string; text: string }> {
  try {
    const html = await render(React.createElement(template, data ?? {}));
    const text = await render(React.createElement(template, data ?? {}), { plainText: true });
    return { html, text };
  } catch (error) {
    throw new Error(
      `Failed to render email template: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}

export async function sendEmail(payload: EmailPayload): Promise<void> {
  // Mode démo : aucun courriel réel n'est envoyé (adresses fictives)
  if (isDemoMode()) {
    console.info(`[demo] Courriel simulé « ${payload.subject} » →`, payload.to);
    return;
  }
  if (env.EMAIL_PROVIDER === "resend") {
    await sendViaResend(payload);
  } else if (env.EMAIL_PROVIDER === "smtp") {
    await sendViaSMTP(payload);
  } else {
    throw new Error(`Invalid EMAIL_PROVIDER: ${String(env.EMAIL_PROVIDER)}`);
  }
}
