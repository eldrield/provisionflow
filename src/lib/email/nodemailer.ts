import "server-only";
import nodemailer from "nodemailer";
import { env } from "~/env.js";
import type { EmailPayload } from "./send";

export async function sendViaSMTP(payload: EmailPayload): Promise<void> {
  if (!env.SMTP_HOST || !env.SMTP_PORT || !env.SMTP_USER || !env.SMTP_PASS) {
    throw new Error(
      "SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS required when EMAIL_PROVIDER=smtp",
    );
  }
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
  const toArray = Array.isArray(payload.to) ? payload.to : [payload.to];
  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: toArray.join(", "),
    subject: payload.subject,
    html: payload.html,
    text: payload.text,
  });
}
