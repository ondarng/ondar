import { describe, it, expect, vi, afterEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/login",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      signInWithOAuth: vi.fn(),
    },
  },
}));

import LoginPage from "@/app/login/page";
import RegisterPage from "@/app/register/page";

const INSTAGRAM_UA =
  "Mozilla/5.0 (Linux; Android 13; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/112.0.0.0 Mobile Safari/537.36 Instagram 278.0.0.19.115";
const TIKTOK_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36 BytedanceWebview/d8a21c6";
const CHROME_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

describe("INAPP-01 in-app browser detection on login and register", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows banner and hides Google button on login and register for Instagram UA", () => {
    vi.stubGlobal("navigator", { userAgent: INSTAGRAM_UA });

    const loginHtml = renderToStaticMarkup(React.createElement(LoginPage));
    expect(loginHtml).toContain("open this page in your browser (Chrome or Safari)");
    expect(loginHtml).toContain("Copy link");
    expect(loginHtml).not.toContain("Continue with Google");

    const registerHtml = renderToStaticMarkup(React.createElement(RegisterPage));
    expect(registerHtml).toContain("open this page in your browser (Chrome or Safari)");
    expect(registerHtml).toContain("Copy link");
    expect(registerHtml).not.toContain("Continue with Google");
  });

  it("shows banner and hides Google button on login and register for TikTok UA", () => {
    vi.stubGlobal("navigator", { userAgent: TIKTOK_UA });

    const loginHtml = renderToStaticMarkup(React.createElement(LoginPage));
    expect(loginHtml).toContain("open this page in your browser (Chrome or Safari)");
    expect(loginHtml).not.toContain("Continue with Google");

    const registerHtml = renderToStaticMarkup(React.createElement(RegisterPage));
    expect(registerHtml).toContain("open this page in your browser (Chrome or Safari)");
    expect(registerHtml).not.toContain("Continue with Google");
  });

  it("does not show banner and keeps Google button for normal Chrome UA", () => {
    vi.stubGlobal("navigator", { userAgent: CHROME_UA });

    const loginHtml = renderToStaticMarkup(React.createElement(LoginPage));
    expect(loginHtml).not.toContain("open this page in your browser (Chrome or Safari)");
    expect(loginHtml).toContain("Continue with Google");

    const registerHtml = renderToStaticMarkup(React.createElement(RegisterPage));
    expect(registerHtml).not.toContain("open this page in your browser (Chrome or Safari)");
    expect(registerHtml).toContain("Continue with Google");
  });
});
