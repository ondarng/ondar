"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Loader2, Store } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { detectInAppBrowser } from "@/lib/inAppBrowser";

interface ClaimStoreClientProps {
  token: string;
  businessName: string;
  storeSlug: string | null;
  productCount: number;
  currentWhatsapp: string;
}

export function ClaimStoreClient({
  token,
  businessName,
  storeSlug,
  productCount,
  currentWhatsapp,
}: ClaimStoreClientProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState(currentWhatsapp);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hideGoogle, setHideGoogle] = useState(false);
  const claimingGoogleRef = useRef(false);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      const info = detectInAppBrowser(navigator.userAgent);
      setHideGoogle(info.hideGoogle);
    }
  }, []);

  // Complete Google OAuth claim if returning from Google redirect
  useEffect(() => {
    let active = true;
    const isReturningFromGoogle =
      typeof window !== "undefined" &&
      (sessionStorage.getItem("ondar_claim_google_pending") === "1" ||
        new URLSearchParams(window.location.search).has("code"));

    if (!isReturningFromGoogle) return;

    async function completeGoogleClaim(accessToken: string) {
      if (claimingGoogleRef.current || !active) return;
      claimingGoogleRef.current = true;
      setIsGoogleLoading(true);
      setError(null);

      try {
        sessionStorage.removeItem("ondar_claim_google_pending");
        const res = await fetch("/api/claim", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            token,
            mode: "google",
            whatsappNumber: whatsappNumber.trim(),
          }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          window.location.href = data.redirectTo || "/dashboard";
          return;
        }
        if (active) {
          setError(data.error || "Could not claim store with Google.");
          setIsGoogleLoading(false);
        }
      } catch {
        if (active) {
          setError("Network error completing Google claim. Please try again.");
          setIsGoogleLoading(false);
        }
      }
    }

    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    if (code) {
      setIsGoogleLoading(true);
      supabase.auth.exchangeCodeForSession(code).then(({ data }) => {
        if (data?.session?.access_token) {
          completeGoogleClaim(data.session.access_token);
        } else if (active) {
          setIsGoogleLoading(false);
        }
      });
    } else {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.access_token) {
          completeGoogleClaim(session.access_token);
        }
      });
    }

    return () => {
      active = false;
    };
  }, [token, whatsappNumber]);

  const handleGoogleClaim = async () => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      sessionStorage.setItem("ondar_claim_google_pending", "1");
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/claim?token=${encodeURIComponent(token)}`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (oauthError) {
        sessionStorage.removeItem("ondar_claim_google_pending");
        setError(oauthError.message);
        setIsGoogleLoading(false);
      }
    } catch {
      sessionStorage.removeItem("ondar_claim_google_pending");
      setError("Could not connect to Google sign-in.");
      setIsGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          mode: "email",
          email: email.trim(),
          password,
          whatsappNumber: whatsappNumber.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        router.push(data.redirectTo || "/dashboard");
        router.refresh();
      } else {
        setError(data.error || "Could not claim this store.");
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FAF9F6] text-neutral-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-neutral-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#008751] text-xs font-bold">
            <Store className="w-3.5 h-3.5" />
            <span>Your store is ready</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-neutral-950">
            Claim {businessName}
          </h1>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Your storefront{storeSlug ? ` (${storeSlug}.ondar.ng)` : ""} is already set up
            {productCount > 0 ? ` with ${productCount} ${productCount === 1 ? "product" : "products"}` : ""}. Sign in with Google or set an email and password to take over.
          </p>
        </div>

        {!hideGoogle && (
          <>
            <button
              type="button"
              disabled={isGoogleLoading || isSubmitting}
              onClick={handleGoogleClaim}
              className="w-full h-12 rounded-2xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-950 text-sm font-bold flex items-center justify-center gap-2.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              {isGoogleLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Connecting Google...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-neutral-200 w-full" />
              <span className="bg-white px-3 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider shrink-0">
                or with email
              </span>
              <div className="border-t border-neutral-200 w-full" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="claim-email" className="block text-xs font-bold text-neutral-900 mb-1.5">
              Your email address
            </label>
            <input
              id="claim-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950"
            />
          </div>

          <div>
            <label htmlFor="claim-password" className="block text-xs font-bold text-neutral-900 mb-1.5">
              Create your password
            </label>
            <div className="relative">
              <input
                id="claim-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="w-10 h-11 flex items-center justify-center text-neutral-500 absolute right-0.5 top-0 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="claim-whatsapp" className="block text-xs font-bold text-neutral-900 mb-1.5">
              WhatsApp number <span className="font-normal text-neutral-500">(for customer chats)</span>
            </label>
            <input
              id="claim-whatsapp"
              type="tel"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="0803 000 0000"
              className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || isGoogleLoading}
            className="w-full h-12 rounded-2xl bg-[#008751] hover:bg-[#007043] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Claiming your store...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Claim my store</span>
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}
