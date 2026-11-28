export type ContactMethod = "whatsapp" | "telepon" | "email";

export const CONTACT_METHOD_OPTIONS: ReadonlyArray<{ value: ContactMethod; label: string }> = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "telepon", label: "Telepon" },
  { value: "email", label: "Email" },
];

/**
 * Formats Indonesian phone input into readable groups (e.g. 0812-3456-7890)
 * so visitors can spot mistyped digits before submitting.
 */
export function formatIndonesianPhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 4) return digits;
  if (digits.length <= 8) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`;
}

/** Validates Indonesian mobile format (08... or 628..., 10-13 digits). */
export function isValidIndonesianPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, "");
  return /^(08\d{8,11}|628\d{8,11})$/.test(digits);
}

/** Normalizes an Indonesian phone number to wa.me international digits (62...). */
export function normalizeWaDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

/** Extracts clean international digits (62...) from either a raw number or a WhatsApp URL. */
export function extractWaDigitsFromUrlOrPhone(urlOrPhone?: string | null): string {
  if (!urlOrPhone) return "";
  const trimmed = urlOrPhone.trim();
  const phoneMatch = trimmed.match(/[?&]phone=([+\d]+)/);
  if (phoneMatch?.[1]) return normalizeWaDigits(phoneMatch[1]);
  const waMatch = trimmed.match(/wa\.me\/([+\d]+)/);
  if (waMatch?.[1]) return normalizeWaDigits(waMatch[1]);
  return normalizeWaDigits(trimmed);
}

/** Builds a clean https://wa.me/... link with a custom pre-filled message. */
export function buildCustomWaUrl(urlOrPhone: string | null | undefined, message: string): string | null {
  const digits = extractWaDigitsFromUrlOrPhone(urlOrPhone);
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** Builds a short human-friendly reference code from a submission UUID. */
export function formatRefCode(id?: string | null): string {
  if (!id) return "";
  const clean = id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase();
  return clean ? `#KLP-${clean}` : "";
}
