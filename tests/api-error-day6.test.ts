import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockCaptureException } = vi.hoisted(() => ({
  mockCaptureException: vi.fn(),
}));

vi.mock("@sentry/nextjs", () => ({
  captureException: mockCaptureException,
}));

import { handleApiError } from "@/lib/apiError";

describe("Day 6 API error helper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("logs the real error, reports to Sentry, and returns generic 500 JSON", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secretError = new Error("postgres://user:secret@db.internal:5432 failed");

    const res = handleApiError(secretError, "Test route error", "Something went wrong", {
      success: false,
    });
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body).toEqual({
      success: false,
      error: "Something went wrong",
    });
    expect(JSON.stringify(body)).not.toContain("secret");
    expect(errSpy).toHaveBeenCalledWith("Test route error:", secretError);
    expect(mockCaptureException).toHaveBeenCalledWith(secretError, {
      tags: { apiContext: "Test route error" },
    });

    errSpy.mockRestore();
  });
});
