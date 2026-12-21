import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

function walkSrc(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkSrc(full));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe("Encoding and CSV UTF-8 BOM checks (Problem C)", () => {
  it("contains no stray '?' where ₦ or · was corrupted across src/", () => {
    const files = walkSrc(path.join(process.cwd(), "src"));
    const hits: string[] = [];

    for (const file of files) {
      const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (/\uFFFD/.test(line) || /â‚¦/.test(line)) {
          hits.push(`${path.relative(process.cwd(), file)}:${idx + 1}: replacement/mojibake`);
        }
        if (
          (/\?\{/.test(line) ||
            /-\?\{/.test(line) ||
            /`\?\$\{/.test(line) ||
            /Added!\s*\?/.test(line) ||
            /\?\s*@\{storeSlug\}/.test(line)) &&
          !line.includes("Remember your password?") &&
          !line.includes("New to Ondar?") &&
          !line.includes("Already have a shop?") &&
          !line.includes("`?${search}`")
        ) {
          hits.push(`${path.relative(process.cwd(), file)}:${idx + 1}: ${line.trim()}`);
        }
      });
    }

    expect(hits).toEqual([]);
  });

  it("prepends UTF-8 BOM (\\uFEFF) to CSV exports in AnalyticsClient and CustomersClient", () => {
    const analytics = fs.readFileSync(
      path.join(process.cwd(), "src/components/analytics/AnalyticsClient.tsx"),
      "utf8"
    );
    const customers = fs.readFileSync(
      path.join(process.cwd(), "src/components/customers/CustomersClient.tsx"),
      "utf8"
    );

    expect(analytics).toContain('data:text/csv;charset=utf-8,\\uFEFF');
    expect(customers).toContain('new Blob(["\\uFEFF" + csv]');
  });
});
