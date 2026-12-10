import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";
import { releaseExpiredHolds } from "@/lib/holdExpiry";

/**
 * INV-04 Hold-expiry job endpoint
 * Can be triggered periodically (e.g. Vercel cron, Render cron, or internal scheduler)
 */
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    // Fail closed: require CRON_SECRET to be configured and matched
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await releaseExpiredHolds();

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      ...result,
    });
  } catch (error: unknown) {
    return handleApiError(error, "Hold expiry routine error", "Failed to process hold expirations", {
      success: false,
    });
  }
}

export async function POST(req: NextRequest) {
  return GET(req);
}
