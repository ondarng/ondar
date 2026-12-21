import { describe, it, expect, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";

const mockCaptureException = vi.fn();
vi.mock("@sentry/nextjs", () => ({
  captureException: (...args: unknown[]) => mockCaptureException(...args),
}));

import { GET as testErrorGet } from "@/app/api/test-error/route";

describe("/api/test-error preview-only Sentry test route", () => {
  const origEnv = process.env.VERCEL_ENV;

  afterEach(() => {
    if (origEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = origEnv;
    vi.clearAllMocks();
  });

  it("returns 404 when VERCEL_ENV is unset or production", async () => {
    delete process.env.VERCEL_ENV;
    const res1 = await testErrorGet(new NextRequest("http://localhost/api/test-error"));
    expect(res1.status).toBe(404);

    process.env.VERCEL_ENV = "production";
    const res2 = await testErrorGet(new NextRequest("http://localhost/api/test-error"));
    expect(res2.status).toBe(404);
    expect(mockCaptureException).not.toHaveBeenCalled();
  });

  it("triggers 500 and Sentry.captureException when VERCEL_ENV is preview", async () => {
    process.env.VERCEL_ENV = "preview";
    const res = await testErrorGet(new NextRequest("http://localhost/api/test-error"));
    expect(res.status).toBe(500);
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
  });
});
