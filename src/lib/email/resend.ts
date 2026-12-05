import "server-only";
import { Resend } from "resend";
import { env } from "~/env.js";
import type { EmailPayload } from "./send";

export async function sendViaResend({ to, subject, html, text }: EmailPayload): Promise<void> {
  if (!env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY is required when EMAIL_PROVIDER=resend");
  }
  if (!env.EMAIL_FROM) {
    throw new Error("EMAIL_FROM is required when sending emails");
  }
  const resend = new Resend(env.RESEND_API_KEY);
  const toArray = Array.isArray(to) ? to : [to];
  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: toArray,
    subject,
    html,
    text,
  });
  if (error) {
    throw new Error(`Resend delivery failed: ${error.message}`);
  }
}
