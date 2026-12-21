import { describe, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";

const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    productImage: {
      findUnique: vi.fn(async () => ({
        id: "img_1",
        url: TINY_PNG_DATA_URL,
        product: { status: "ACTIVE", merchant: { businessProfile: { slug: "amara" } } },
      })),
    },
  },
}));

import { GET as productImageGet } from "@/app/api/images/product/[id]/route";

describe("PERF-4G-01 CDN edge caching on product image route", () => {
  it("includes s-maxage=31536000 in Cache-Control header", async () => {
    const res = await productImageGet(new NextRequest("http://localhost/api/images/product/img_1"), {
      params: Promise.resolve({ id: "img_1" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=31536000");
  });
});
