"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { DnsInstructionRecord } from "@/lib/customDomains";

interface CustomDomainClientProps {
  storeSlug: string;
  initialDomain: string | null;
  initialVerified: boolean;
  initialVercelConfigured: boolean;
  initialDnsRecords: DnsInstructionRecord[];
}

export function CustomDomainClient({
  storeSlug,
  initialDomain,
  initialVerified,
  initialVercelConfigured,
  initialDnsRecords,
}: CustomDomainClientProps) {
  const [connectedDomain, setConnectedDomain] = useState<string | null>(initialDomain);
  const [isVerified, setIsVerified] = useState(initialVerified);
  const [vercelConfigured, setVercelConfigured] = useState(initialVercelConfigured);
  const [dnsRecords, setDnsRecords] = useState<DnsInstructionRecord[]>(initialDnsRecords);

  const [domainInput, setDomainInput] = useState(initialDomain || "");
  const [isSaving, setIsSaving] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyValue = (val: string, key: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSaving(true);

    try {
      const res = await fetch("/api/settings/domain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: domainInput }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Could not connect domain.");
        return;
      }

      setConnectedDomain(data.customDomain);
      setIsVerified(Boolean(data.customDomainVerified));
      setVercelConfigured(Boolean(data.vercelConfigured));
      setDnsRecords(Array.isArray(data.dnsRecords) ? data.dnsRecords : []);
      setDomainInput(data.customDomain || "");
      setSuccessMsg(
        data.customDomainVerified
          ? `${data.customDomain} is connected and live!`
          : `Domain saved! Add the DNS records below at your domain registrar, then click Verify DNS.`
      );
    } catch {
      setErrorMsg("Network error connecting domain. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleVerify = async () => {
    if (isVerifying) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsVerifying(true);

    try {
      const res = await fetch("/api/settings/domain", { method: "PATCH" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Could not verify DNS right now.");
        return;
      }
      setIsVerified(Boolean(data.customDomainVerified));
      setVercelConfigured(Boolean(data.vercelConfigured));
      if (Array.isArray(data.dnsRecords)) setDnsRecords(data.dnsRecords);

      if (data.customDomainVerified) {
        setSuccessMsg(`${data.customDomain} is verified and active!`);
      } else if (!data.vercelConfigured) {
        setErrorMsg(
          "Hosting verification requires VERCEL_TOKEN and VERCEL_PROJECT_ID environment variables on your deployment."
        );
      } else {
        setErrorMsg(
          data.error || "DNS records haven't propagated yet. Wait a few minutes and try again."
        );
      }
    } catch {
      setErrorMsg("Network error checking DNS.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleDisconnect = async () => {
    if (isRemoving) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsRemoving(true);

    try {
      const res = await fetch("/api/settings/domain", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Could not disconnect domain.");
        return;
      }
      setConnectedDomain(null);
      setIsVerified(false);
      setDnsRecords([]);
      setDomainInput("");
      setSuccessMsg("Custom domain disconnected.");
    } catch {
      setErrorMsg("Network error disconnecting domain.");
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 pb-24 text-neutral-950 antialiased">
      <div className="sticky top-0 z-30 bg-white border-b border-neutral-200 px-4 h-14 flex items-center justify-between">
        <Link
          href="/more"
          aria-label="Back"
          className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-700 hover:bg-neutral-200 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <span className="text-sm font-bold text-neutral-950">Custom Domain</span>
        <Link
          href={connectedDomain && isVerified ? `https://${connectedDomain}` : `/s/${storeSlug}`}
          target="_blank"
          className="h-10 px-3 rounded-full border border-neutral-200 text-xs font-semibold text-neutral-700 hover:text-neutral-950 inline-flex items-center gap-1"
        >
          <span>Visit</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="max-w-md mx-auto px-4 py-5 space-y-4">
        {/* Default Ondar Subdomain */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
              Default Ondar Link
            </div>
            <div className="text-sm font-bold text-neutral-950 truncate mt-0.5">
              {storeSlug}.ondar.ng
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">
            Always active
          </span>
        </div>

        {/* Connect Domain Form */}
        <form
          onSubmit={handleConnect}
          className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-3"
        >
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#00A859]" />
            <h1 className="text-sm font-bold text-neutral-950">
              {connectedDomain ? "Manage custom domain" : "Connect your own domain"}
            </h1>
          </div>
          <p className="text-xs text-neutral-500 leading-relaxed">
            Use a domain you bought on Namecheap, WhoGoHost, or GoDaddy (e.g.{" "}
            <strong className="text-neutral-800">amarastudio.com</strong> or{" "}
            <strong className="text-neutral-800">shop.amarastudio.com</strong>).
          </p>

          <input
            type="text"
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="e.g. amarastudio.com"
            className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
          />

          <button
            type="submit"
            disabled={isSaving || !domainInput.trim()}
            className="w-full h-11 rounded-xl bg-neutral-950 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Connecting...</span>
              </>
            ) : (
              <span>{connectedDomain ? "Update domain" : "Connect domain"}</span>
            )}
          </button>
        </form>

        {errorMsg && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-xs font-semibold text-red-700">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center gap-2 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-[#00A859] shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Connected Domain Status & DNS Instructions */}
        {connectedDomain && (
          <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs text-neutral-500">Domain</div>
                <div className="text-sm font-bold text-neutral-950 truncate">
                  {connectedDomain}
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                  isVerified
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {isVerified ? "Verified ✓" : "Pending DNS"}
              </span>
            </div>

            {!vercelConfigured && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-900 leading-relaxed">
                <strong>Hosting API note:</strong> Set <code>VERCEL_TOKEN</code> and{" "}
                <code>VERCEL_PROJECT_ID</code> in Vercel environment variables so Ondar can
                auto-attach domains and issue SSL certificates automatically.
              </div>
            )}

            {dnsRecords.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-neutral-900">
                  Add these DNS records at your registrar
                </div>
                {dnsRecords.map((rec, idx) => (
                  <div
                    key={`${rec.type}-${rec.name}-${idx}`}
                    className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-neutral-900 text-white text-[10px] font-bold">
                        {rec.type}
                      </span>
                      <span className="text-[11px] text-neutral-500">{rec.purpose}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <div className="text-[10px] uppercase text-neutral-400 font-bold">
                          Host / Name
                        </div>
                        <div className="font-mono font-bold text-neutral-900 truncate">
                          {rec.name}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase text-neutral-400 font-bold">
                            Value
                          </div>
                          <div className="font-mono font-bold text-neutral-900 truncate">
                            {rec.value}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyValue(rec.value, `${idx}`)}
                          className="h-8 px-2.5 rounded-lg border border-neutral-300 bg-white text-[11px] font-bold text-neutral-800 inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          {copiedKey === `${idx}` ? (
                            <Check className="w-3 h-3 text-[#00A859]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedKey === `${idx}` ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={isVerifying}
                onClick={handleVerify}
                className="h-11 rounded-xl bg-[#00A859] hover:bg-[#008f4c] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isVerifying ? "animate-spin" : ""}`} />
                <span>{isVerifying ? "Checking..." : "Verify DNS"}</span>
              </button>

              <button
                type="button"
                disabled={isRemoving}
                onClick={handleDisconnect}
                className="h-11 rounded-xl border border-neutral-300 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 disabled:opacity-50 text-neutral-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isRemoving ? "Removing..." : "Disconnect"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
