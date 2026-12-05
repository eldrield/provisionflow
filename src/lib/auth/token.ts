import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { env } from "~/env";

export interface QuestionnaireTokenPayload {
  requestId: string;
  managerId: string;
  expiresAt: number; // Unix ms timestamp
}

function computeHmac(payload: QuestionnaireTokenPayload): string {
  return createHmac("sha256", env.QUESTIONNAIRE_SECRET)
    .update(JSON.stringify(payload))
    .digest("hex");
}

// 7 days TTL for questionnaire links (ms)
export const QUESTIONNAIRE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function generateQuestionnaireToken(
  requestId: string,
  managerId: string,
  /**
   * Optional future expiry timestamp in **milliseconds since epoch**. When omitted the
   * default `QUESTIONNAIRE_TTL_MS` will be added to current time so that the caller
   * and database can persist the same value and later recompute the signature.
   */
  expiresAtMs?: number,
): string {
  const expiresAt = expiresAtMs ?? Date.now() + QUESTIONNAIRE_TTL_MS;
  const payload: QuestionnaireTokenPayload = {
    requestId,
    managerId,
    expiresAt,
  };
  return computeHmac(payload);
}

export function validateTokenSignature(
  token: string,
  payload: QuestionnaireTokenPayload,
): boolean {
  const expected = computeHmac(payload);
  try {
    // Buffer lengths must match for timingSafeEqual — both are 64-char hex = 32 bytes
    const tokenBuf = Buffer.from(token, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    if (tokenBuf.length !== expectedBuf.length) return false;
    return timingSafeEqual(tokenBuf, expectedBuf);
  } catch {
    return false; // invalid hex or other error
  }
}
