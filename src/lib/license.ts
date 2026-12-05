// Utility helpers for software license features

/**
 * Masks a software license key by keeping the first 4 and last 4 characters
 * and replacing the middle section with bullet characters.
 * If the key is 8 characters or less, returns a fully masked string.
 */
export function maskLicenseKey(key: string): string {
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}
