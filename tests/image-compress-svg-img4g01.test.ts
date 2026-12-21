import { describe, it, expect } from "vitest";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";

describe("IMG-4G-01 image compression & SVG rejection", () => {
  it("rejects image/svg+xml in compressImageFileToDataUrl with a clear message", async () => {
    const svgFile = new File(["<svg onload='alert(1)'></svg>"], "bad.svg", {
      type: "image/svg+xml",
    });

    await expect(compressImageFileToDataUrl(svgFile)).rejects.toThrow(
      /SVG images are not supported/i
    );
  });
});
