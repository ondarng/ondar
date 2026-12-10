"use client";

import React, { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

export default function GlobalRootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
    console.error("Global root error boundary caught:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FBF8F3] text-[#14110F] flex flex-col items-center justify-center px-6 py-12 antialiased font-sans">
        <div className="w-full max-w-[400px] text-center space-y-4">
          <span className="inline-block px-3 py-1 rounded-full bg-[#FFF5DC] text-[#7A5B12] text-xs font-extrabold">
            Temporary error
          </span>
          <h1 className="text-2xl font-black tracking-tight text-[#14110F]">
            Something went wrong
          </h1>
          <p className="text-xs text-[#4A4540] leading-relaxed">
            A temporary error occurred while loading this page. Your store and orders are safe.
          </p>
          <div className="pt-2 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                reset();
                if (typeof window !== "undefined") {
                  window.location.reload();
                }
              }}
              className="w-full py-3 px-4 rounded-[15px] bg-[#0B6B4B] hover:bg-[#09593E] text-white text-xs font-extrabold cursor-pointer"
            >
              Reload page
            </button>
            <a
              href="/"
              className="block w-full py-3 px-4 rounded-[15px] bg-white border border-[#ECE6DC] text-[#14110F] text-xs font-bold"
            >
              Go to home
            </a>
          </div>
          {error?.digest && (
            <p className="text-[10px] text-[#8B847C] font-mono">Ref: {error.digest}</p>
          )}
        </div>
      </body>
    </html>
  );
}
