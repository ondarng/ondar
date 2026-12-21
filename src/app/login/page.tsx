"use client";

import React, { useState } from "react";
import { detectInAppBrowser } from "@/lib/inAppBrowser";
import { InAppBrowserBanner } from "@/components/auth/InAppBrowserBanner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HelpCircle, Eye, EyeOff, ArrowRight, Loader2, ShieldCheck, AlertTriangle } from "lucide-react";
import { OndarLogo } from "@/components/OndarLogo";
import { GoogleIcon } from "@/components/GoogleIcon";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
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

  React.useEffect(() => {
    let isSubscribed = true;

    async function handleSessionSync(session: {
      access_token?: string;
      user?: { email?: string | null; id: string } | null;
    }) {
      if (!session?.user?.email || !session?.access_token) return;
      try {
        setIsGoogleLoading(true);
        const syncRes = await fetch("/api/auth/sync-session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            email: session.user.email,
            supabaseId: session.user.id,
          }),
        });
        const syncData = await syncRes.json().catch(() => ({}));
        if (syncRes.ok) {
          window.location.href = syncData.redirectTo || "/dashboard";
          return;
        }
        if (isSubscribed) {
          setErrorMessage(
            syncData.error || "Could not complete sign-in. Please try again."
          );
        }
      } catch (err) {
        console.error("Session sync error:", err);
        if (isSubscribed) {
          setErrorMessage("Unable to connect to the authentication service. Please try again.");
        }
      } finally {
        if (isSubscribed) setIsGoogleLoading(false);
      }
    }

    // 1. Check if Supabase already holds an active session in local storage / cookies
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isSubscribed) return;
      if (session?.user?.email && session?.access_token) {
        handleSessionSync(session);
      }
    });

    // 2. Listen for auth state changes (e.g. OAuth hash fragment parsed by browser)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!isSubscribed) return;
      if (
        session?.user?.email &&
        session?.access_token &&
        (event === "SIGNED_IN" || event === "INITIAL_SESSION")
      ) {
        handleSessionSync(session);
      }
    });

    // 3. Handle query params & code exchange
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const clientExchange = params.get("client_exchange");

      if (code) {
        setIsGoogleLoading(true);
        // Attempt client-side PKCE exchange directly with local storage verifier
        supabase.auth.exchangeCodeForSession(code).then(async ({ data, error }) => {
          if (!isSubscribed) return;
          if (data?.session?.user?.email && data?.session?.access_token) {
            await handleSessionSync(data.session);
          } else if (!clientExchange) {
            // If client exchange wasn't forced and didn't find session, try server route
            window.location.href = `/api/auth/callback?code=${encodeURIComponent(code)}&next=/dashboard`;
          } else {
            setIsGoogleLoading(false);
            setErrorMessage(error?.message || "Google sign-in could not be completed. Please try again.");
          }
        }).catch(() => {
          if (!isSubscribed) return;
          if (!clientExchange) {
            window.location.href = `/api/auth/callback?code=${encodeURIComponent(code)}&next=/dashboard`;
          } else {
            setIsGoogleLoading(false);
            setErrorMessage("Google sign-in could not be completed. Please try again.");
          }
        });

        return () => {
          isSubscribed = false;
          subscription.unsubscribe();
        };
      }

      const err = params.get("error");
      if (err === "oauth_failed") {
        setErrorMessage("Google authentication failed. Please try again or log in with email.");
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

    return () => {
      isSubscribed = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email || !password) {
      setErrorMessage("Please enter both email and password.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMessage(
          data.error || "Incorrect email or password. Please check your details and try again."
        );
        setIsLoading(false);
        return;
      }

      window.location.href = data.redirectTo || "/dashboard";
    } catch {
      setErrorMessage("Unable to connect to the authentication service. Please check your connection.");
      setIsLoading(false);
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
          <OndarLogo />
          <Link
            href="/help?topic=login"
            className="flex items-center gap-1.5 text-neutral-500 hover:text-neutral-900 transition-colors text-sm font-medium py-1 px-2 rounded-lg"
          >
            <HelpCircle className="w-4 h-4 text-neutral-500" />
            <span>Help</span>
          </Link>
        </header>

        {/* Hero Copy */}
        <section className="mt-2 mb-6">
          <h1 className="text-[34px] leading-[1.12] font-black tracking-tight text-neutral-900">
            Good to have you back<span className="text-[#00A859]">.</span>
          </h1>

          <p className="mt-2.5 text-[14px] leading-relaxed text-neutral-500 font-normal">
            Log in to manage your shop, orders and payouts.
          </p>
        </section>

        {inApp.isInApp && <InAppBrowserBanner />}

        {/* Error Alert with helpful Forgot Password link */}
        {errorMessage && (
          <div className="mb-4 p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-medium animate-in fade-in duration-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p>{errorMessage}</p>
              <div className="mt-1.5 flex items-center gap-3 text-[11px]">
                <Link
                  href="/forgot-password"
                  className="font-bold underline text-red-800 hover:text-red-950"
                >
                  Reset your password →
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Email Field */}
          <div>
            <label
              htmlFor="email"
              className="block text-xs font-bold text-neutral-900 mb-1.5"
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
              placeholder="you@example.com"
              className="w-full px-4 py-3.5 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[15px] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-xs disabled:opacity-60"
            />
          </div>

          {/* Password Field */}
          <div>
            <label
              htmlFor="password"
              className="block text-xs font-bold text-neutral-900 mb-1.5"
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
                placeholder="Enter your password"
                className="w-full px-4 py-3.5 pr-12 rounded-2xl border border-neutral-200 bg-white text-neutral-900 text-[15px] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#00A859]/20 focus:border-[#00A859] transition-all shadow-xs disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 p-1"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5 text-neutral-400" />
                ) : (
                  <Eye className="w-5 h-5 text-neutral-400" />
                )}
              </button>
            </div>
          </div>

          {/* Forgot Password Link */}
          <div className="text-right">
            <Link
              href="/forgot-password"
              className="text-xs font-bold text-[#00A859] hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          {/* Primary CTA */}
          <button
            type="submit"
            disabled={isLoading || isGoogleLoading}
            className="w-full mt-2 py-4 px-6 rounded-2xl bg-[#00A859] hover:bg-[#00964E] text-white font-bold text-base flex items-center justify-center gap-2 transition-all shadow-sm hover:shadow active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Logging in...</span>
                </>
              ) : (
                <>
                  <span>Log in</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

          {!inApp.hideGoogle && (
            <>
              <p className="text-xs text-neutral-500 text-center font-normal mt-1">
              Or use your Google account
            </p>

          {/* Google Sign-In Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isGoogleLoading}
            className="w-full py-4 px-4 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-900 font-bold text-[15px] flex items-center justify-center gap-3 transition-all shadow-xs active:scale-[0.99] disabled:opacity-60 cursor-pointer"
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

          {/* Security Cookie Note */}
          <div className="flex items-start gap-2.5 mt-2 px-1">
            <ShieldCheck className="w-4 h-4 text-neutral-400 mt-0.5 shrink-0" />
            <p className="text-xs text-neutral-500 leading-relaxed font-normal">
              Stay securely logged in for 30 days on this device. Log out on shared devices.
            </p>
          </div>
        </form>

        {/* Footer Create Shop Link */}
        <footer className="text-center pt-8 pb-6 border-t border-neutral-100 mt-6">
          <p className="text-[14px] text-neutral-600">
            New to Ondar?{" "}
            <Link
              href="/register"
              className="text-[#00A859] font-bold hover:underline"
            >
              Create a shop
            </Link>
          </p>
        </footer>
      </div>
    </main>
  );
}
