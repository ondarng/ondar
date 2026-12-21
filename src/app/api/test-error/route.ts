import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/apiError";

export async function GET(_req: NextRequest) {
  if (process.env.VERCEL_ENV !== "preview") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return handleApiError(
    new Error("Intentional preview Sentry test error"),
    "Preview test-error",
    "Intentional preview test error"
  );
}
