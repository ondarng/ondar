import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";

/**
 * Logs an unexpected server error, reports it to Sentry (no-op if DSN is unset),
 * and returns a generic 500 JSON response without leaking internal error details.
 */
export function handleApiError(
  error: unknown,
  context: string,
  genericMessage = "Something went wrong. Please try again.",
  extraFields?: Record<string, unknown>
) {
  console.error(`${context}:`, error);
  try {
    Sentry.captureException(error, { tags: { apiContext: context } });
  } catch {
    // Never let telemetry failures mask an error response
  }
  return NextResponse.json(
    {
      ...(extraFields ?? {}),
      error: genericMessage,
    },
    { status: 500 }
  );
}
