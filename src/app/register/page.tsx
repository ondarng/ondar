"use client";

import React, { useState, useEffect } from "react";
import { detectInAppBrowser } from "@/lib/inAppBrowser";
import { InAppBrowserBanner } from "@/components/auth/InAppBrowserBanner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HelpCircle, Eye, EyeOff, ArrowRight, Loader2 } from "lucide-react";
import { OndarLogo } from "@/components/OndarLogo";
import { GoogleIcon } from "@/components/GoogleIcon";
import { supabase } from "@/lib/supabase";
import { extractUtmFromSearch, type UtmAttribution } from "@/lib/utm";
import { CONFIG } from "@/lib/config";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [inApp] = useState(() =>
    detectInAppBrowser(typeof navigator !== "undefined" ? navigator.userAgent : "")
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [attribution, setAttribution] = useState<UtmAttribution>({
    utmSource: null,
    utmMedium: null,
    utmCampaign: null,
    signupReferrer: null,
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      setAttribution(extractUtmFromSearch(window.location.search, document.referrer));
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      if (code) {
        window.location.href = `/api/auth/callback?code=${encodeURIComponent(code)}`;
        return;
      }
      const err = params.get("error");
      if (err === "oauth_failed") {
        setErrorMessage("Google authentication failed. Please try again or sign up with email.");
      } else if (err === "missing_code") {
        setErrorMessage("Authentication code was missing. Please try again.");
      } else if (err === "oauth_account_mismatch") {
        setErrorMessage("An account with this email exists with a different login method.");
      } else if (err === "oauth_unavailable") {
        setErrorMessage("OAuth service is temporarily unavailable.");
      } else if (err) {
        setErrorMessage(decodeURIComponent(err));
      }
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email || !password) {
      setErrorMessage("Please enter both email and password.");
      return;
    }

    if (!acceptedTerms) {
      setErrorMessage("Please confirm you are at least 18 years old and agree to the Terms of Service.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/register/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success || !data.otpToken) {
        setErrorMessage(data.error || "Failed to send verification code. Please try again.");
        return;
      }

      setOtpToken(data.otpToken);
      setOtpCode("");
    } catch {
      setErrorMessage("Unable to connect to the server. Please check your internet connection.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!otpToken || otpCode.trim().length !== 6) {
      setErrorMessage("Please enter the 6-digit code sent to your email.");
      return;
    }

    setIsVerifyingCode(true);
    try {
      const res = await fetch("/api/auth/register/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          otpToken,
          code: otpCode.trim(),
          utmSource: attribution.utmSource,
          utmMedium: attribution.utmMedium,
          utmCampaign: attribution.utmCampaign,
          signupReferrer: attribution.signupReferrer,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data.error || "Invalid or expired code. Please try again.");
        return;
      }
      window.location.href = data.redirectTo || "/onboarding";
    } catch {
      setErrorMessage("Unable to connect to the server. Please check your internet connection.");
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    setErrorMessage(null);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        console.error("Supabase OAuth error:", error);
        setErrorMessage(error.message);
        setIsGoogleLoading(false);
        return;
      }

      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (err: unknown) {
      console.error("Google sign in exception:", err);
      setErrorMessage("Unable to connect to Google service. Please try again.");
      setIsGoogleLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FDFDFD] flex flex-col justify-between items-center px-6 py-8 antialiased selection:bg-[#00A859]/20 selection:text-[#00A859]">
      <div className="w-full max-w-[390px] mx-auto flex flex-col">
        {/* Top Header */}
        <header className="flex items-center justify-between pt-2 pb-6">
          <Link href="/">
            <OndarLogo />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/help?topic=signup"
              className="flex items-center gap-1 text-neutral-500 hover:text-neutral-900 transition-colors text-sm font-medium py-1 px-2 rounded-lg"
            >
              <HelpCircle className="w-4 h-4 text-neutral-500" />
              <span>Help</span>
            </Link>
            <Link
              href="/login"
              className="text-neutral-500 hover:text-neutral-900 transition-colors text-sm font-semibold py-1 px-2 rounded-lg"
            >
              Log in
            </Link>
          </div>
        </header>

        {/* Hero Copy */}
        <section className="mt-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-2 h-2 rounded-full bg-[#EAB308] inline-block" />
            <span className="text-[11px] font-extrabold tracking-wider text-[#00A859] uppercase">
              SELL FASTER, STRESS LESS.
            </span>
          </div>

          <h1 className="text-[34px] leading-[1.12] font-black tracking-tight text-neutral-900">
            Create your
            <br />
            Ondar shop
            <span className="text-[#00A859]">.</span>
          </h1>

          <p className="mt-2.5 text-[13px] font-semibold text-[#008751]">
            {CONFIG.TRIAL_DAYS} days free, no card needed. Then ₦{CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")} a month. No commission on your sales.
          </p>

          <p className="mt-2 text-[14px] leading-relaxed text-neutral-500 font-normal">
            Start with email and password. Your business details, WhatsApp
            number, and first product come next.
          </p>
        </section>

        {inApp.isInApp && <InAppBrowserBanner />}

        {/* Error Alert */}
        {errorMessage && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-medium animate-in fade-in duration-200">
            {errorMessage}
          </div>
        )}

        {/* Registration Form or 6-Digit Email Verification */}
        {otpToken ? (
          <form onSubmit={handleVerifyCode} className="mt-6 flex flex-col gap-4">
            <div className="p-4 rounded-2xl bg-[#ECFDF5] border border-emerald-100 text-xs text-[#065F46] leading-relaxed">
              We sent a 6-digit verification code from <strong>noreply@ondar.ng</strong> to{" "}
              <strong>{email}</strong>. Enter it below to start setting up your shop.
            </div>

            <div>
              <label
                htmlFor="otpCode"
                className="block text-sm font-bold text-neutral-900 mb-1.5"
              >
                6-digit verification code
              </label>
              <input
                id="otpCode"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                disabled={isVerifyingCode || isLoading}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="w-full px-4 py-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-center text-xl font-black tracking-[0.35em] placeholder:text-neutral-300 placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-sm disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={isVerifyingCode || otpCode.length !== 6}
              className="w-full mt-1 py-4 px-6 rounded-2xl bg-[#00A859] hover:bg-[#00964E] text-white font-bold text-base flex items-center justify-center gap-2 transition-all shadow-sm active:scale-[0.99] disabled:opacity-50 cursor-pointer"
            >
              {isVerifyingCode ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <span>Verify &amp; continue</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                disabled={isLoading || isVerifyingCode}
                onClick={handleSubmit}
                className="font-bold text-[#00A859] hover:underline cursor-pointer disabled:opacity-50"
              >
                {isLoading ? "Sending..." : "Resend code"}
              </button>
              <button
                type="button"
                disabled={isLoading || isVerifyingCode}
                onClick={() => {
                  setOtpToken(null);
                  setOtpCode("");
                  setErrorMessage(null);
                }}
                className="text-neutral-500 hover:text-neutral-800 font-medium cursor-pointer"
              >
                Change email
              </button>
            </div>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          {/* Email Field */}
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-bold text-neutral-900 mb-1.5"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              disabled={isLoading || isGoogleLoading}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@business.com"
              className="w-full px-4 py-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[15px] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-sm disabled:opacity-60"
            />
          </div>

          {/* Password Field */}
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-bold text-neutral-900 mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                disabled={isLoading || isGoogleLoading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password"
                className="w-full px-4 py-3.5 pr-12 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[15px] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-sm disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-700 p-1"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5 text-neutral-500" />
                ) : (
                  <Eye className="w-5 h-5 text-neutral-500" />
                )}
              </button>
            </div>
            <p className="text-xs text-neutral-400 mt-1.5 font-normal">
              At least 8 characters.
            </p>
          </div>

          {!inApp.hideGoogle && (
            <>
              {/* Google Sign-In Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isLoading || isGoogleLoading}
            className="w-full mt-2 py-3.5 px-4 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-900 font-bold text-[15px] flex items-center justify-center gap-3 transition-all shadow-sm active:scale-[0.99] disabled:opacity-60 cursor-pointer"
          >
            {isGoogleLoading ? (
              <Loader2 className="w-5 h-5 animate-spin text-neutral-500" />
            ) : (
              <GoogleIcon className="w-5 h-5" />
            )}
            <span>Continue with Google</span>
          </button>

            </>
          )}

          {/* Age & Terms Checkbox */}
          <label className="flex items-start gap-2.5 cursor-pointer mt-1 select-none">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              disabled={isLoading || isGoogleLoading}
              className="mt-0.5 w-4 h-4 rounded border-neutral-300 text-[#00A859] focus:ring-[#00A859]/30 focus:ring-offset-0 cursor-pointer accent-[#00A859]"
            />
            <span className="text-[12px] leading-snug text-neutral-600">
              I confirm that I am at least 18 years old and agree to Ondar&apos;s{" "}
              <Link href="/terms" target="_blank" className="text-[#00A859] font-semibold hover:underline">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy" target="_blank" className="text-[#00A859] font-semibold hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>

          {/* Primary CTA Button */}
          <button
            type="submit"
            disabled={isLoading || isGoogleLoading || !acceptedTerms}
            className="w-full mt-1 py-4 px-6 rounded-2xl bg-[#00A859] hover:bg-[#00964E] text-white font-bold text-base flex items-center justify-center gap-2 transition-all shadow-sm hover:shadow active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Creating shop...</span>
              </>
            ) : (
              <>
                <span>Create my shop</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {/* Terms & Privacy */}
          <p className="text-[12px] leading-relaxed text-neutral-500 text-center mt-2 px-2">
            By signing up, you agree to our{" "}
            <Link
              href="/terms"
              className="text-[#00A859] font-semibold hover:underline"
            >
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="text-[#00A859] font-semibold hover:underline"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </form>
        )}

        {/* Divider */}
        <hr className="border-t border-neutral-100 my-7" />

        {/* Footer Login Link */}
        <footer className="text-center pb-6">
          <p className="text-[14px] text-neutral-600">
            Already have a shop?{" "}
            <Link
              href="/login"
              className="text-[#00A859] font-bold hover:underline"
            >
              Log in
            </Link>
          </p>
        </footer>
      </div>
    </main>
  );
}
