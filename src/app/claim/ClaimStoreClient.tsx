"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Loader2, Store } from "lucide-react";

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
  const [error, setError] = useState<string | null>(null);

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
            {productCount > 0 ? ` with ${productCount} ${productCount === 1 ? "product" : "products"}` : ""}. Enter your email and choose a password to take over.
          </p>
        </div>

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
            disabled={isSubmitting}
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
