import { describe, it, expect, afterEach } from "vitest";
import { getSupportWhatsappUrl } from "@/lib/constants";

describe("Day 6 Onboarding WhatsApp support link", () => {
  const originalEnv = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP_NUMBER;

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP_NUMBER;
    } else {
      process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP_NUMBER = originalEnv;
    }
  });

  it("uses NEXT_PUBLIC_SUPPORT_WHATSAPP_NUMBER when configured", () => {
    process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP_NUMBER = "+234 809 123 4567";
    const url = getSupportWhatsappUrl("Need help");
    expect(url).toBe("https://wa.me/2348091234567?text=Need%20help");
  });

  it("falls back to default Ondar support number when env var is unset", () => {
    delete process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP_NUMBER;
    const url = getSupportWhatsappUrl("Hello");
    expect(url).toBe("https://wa.me/2347070911530?text=Hello");
  });
});
