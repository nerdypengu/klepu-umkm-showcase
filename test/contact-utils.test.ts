import { describe, expect, it } from "vitest";
import {
  buildCustomWaUrl,
  extractWaDigitsFromUrlOrPhone,
  formatIndonesianPhoneDisplay,
  formatRefCode,
  isValidIndonesianPhone,
  normalizeWaDigits,
} from "@/lib/contact-utils";

describe("contact-utils", () => {
  it("formats Indonesian phone numbers into readable groups", () => {
    expect(formatIndonesianPhoneDisplay("081234567890")).toBe("0812-3456-7890");
    expect(formatIndonesianPhoneDisplay("0812")).toBe("0812");
    expect(formatIndonesianPhoneDisplay("0812345")).toBe("0812-345");
    expect(formatIndonesianPhoneDisplay("0812-abc-3456")).toBe("0812-3456");
  });

  it("validates Indonesian mobile phone formats strictly", () => {
    expect(isValidIndonesianPhone("081234567890")).toBe(true);
    expect(isValidIndonesianPhone("0812-3456-7890")).toBe(true);
    expect(isValidIndonesianPhone("6281234567890")).toBe(true);
    expect(isValidIndonesianPhone("0812345")).toBe(false); // too short
    expect(isValidIndonesianPhone("02112345678")).toBe(false); // landline, not 08/628
    expect(isValidIndonesianPhone("abc")).toBe(false);
  });

  it("normalizes Indonesian numbers to 62... for wa.me links", () => {
    expect(normalizeWaDigits("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeWaDigits("6281234567890")).toBe("6281234567890");
    expect(normalizeWaDigits("+62 812 3456 7890")).toBe("6281234567890");
  });

  it("extracts digits from both raw phone numbers and WhatsApp URLs", () => {
    expect(extractWaDigitsFromUrlOrPhone("https://wa.me/6281234567890?text=Halo")).toBe("6281234567890");
    expect(extractWaDigitsFromUrlOrPhone("https://api.whatsapp.com/send?phone=+6281234567890&text=Hi")).toBe(
      "6281234567890",
    );
    expect(extractWaDigitsFromUrlOrPhone("0812-3456-7890")).toBe("6281234567890");
    expect(extractWaDigitsFromUrlOrPhone(null)).toBe("");
  });

  it("builds custom wa.me URLs and returns null for invalid phones", () => {
    const url = buildCustomWaUrl("081234567890", "Halo Admin Klepu");
    expect(url).toBe("https://wa.me/6281234567890?text=Halo%20Admin%20Klepu");
    expect(buildCustomWaUrl("123", "Halo")).toBeNull();
    expect(buildCustomWaUrl(undefined, "Halo")).toBeNull();
  });

  it("formats short reference codes from UUIDs", () => {
    expect(formatRefCode("a1b2c3d4-e5f6-7890-abcd-ef1234567890")).toBe("#KLP-A1B2C3");
    expect(formatRefCode(null)).toBe("");
    expect(formatRefCode(undefined)).toBe("");
  });
});

