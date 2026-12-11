"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Mail,
  Send,
  Eye,
  CheckCircle2,
  AlertCircle,
  FlaskConical,
  Users,
  ShieldCheck,
  Lock,
  RotateCw,
} from "lucide-react";
import { ADMIN_EMAIL_PRESETS, buildAdminBroadcastEmail } from "@/lib/adminEmailTemplates";
import { computeBillingBannerState } from "@/lib/billingBanner";
import { ONDAR_SUPPORT_EMAIL } from "@/lib/constants";
import type { AdminEmailAudience } from "@/app/api/admin/email/route";
import type { AdminEmailMerchantOption } from "@/components/admin/AdminEmailSection";

const SENDER_PRESETS = [
  { id: "support", label: "Ondar Support <support@ondar.ng>", value: "Ondar Support <support@ondar.ng>" },
  { id: "noreply", label: "Ondar <noreply@ondar.ng>", value: "Ondar <noreply@ondar.ng>" },
  { id: "hello", label: "Ondar <hello@ondar.ng>", value: "Ondar <hello@ondar.ng>" },
  { id: "orders", label: "Ondar Orders <order@ondar.ng>", value: "Ondar Orders <order@ondar.ng>" },
  { id: "custom", label: "Custom sender email...", value: "" },
];

export function AdminEmailPageClient({
  initialAuthenticated,
  merchants,
  initialMerchantId,
}: {
  initialAuthenticated: boolean;
  merchants: AdminEmailMerchantOption[];
  initialMerchantId: string | null;
}) {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(initialAuthenticated);
  const [password, setPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [senderPreset, setSenderPreset] = useState<string>("support");
  const [customFromEmail, setCustomFromEmail] = useState<string>("");
  const [replyTo, setReplyTo] = useState<string>(ONDAR_SUPPORT_EMAIL);

  const [presetId, setPresetId] = useState(ADMIN_EMAIL_PRESETS[0].id);
  const [audience, setAudience] = useState<AdminEmailAudience>(
    initialMerchantId ? "selected" : "all"
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initialMerchantId ? [initialMerchantId] : []
  );
  const [merchantFilter, setMerchantFilter] = useState("");

  const [subject, setSubject] = useState(ADMIN_EMAIL_PRESETS[0].subject);
  const [heading, setHeading] = useState(ADMIN_EMAIL_PRESETS[0].heading);
  const [body, setBody] = useState(ADMIN_EMAIL_PRESETS[0].body);
  const [ctaLabel, setCtaLabel] = useState(ADMIN_EMAIL_PRESETS[0].ctaLabel);
  const [ctaUrl, setCtaUrl] = useState(ADMIN_EMAIL_PRESETS[0].ctaUrl);

  const [testEmail, setTestEmail] = useState("");
  const [confirmBroadcast, setConfirmBroadcast] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [resultMsg, setResultMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const resolvedFromEmail =
    senderPreset === "custom"
      ? customFromEmail.trim()
      : SENDER_PRESETS.find((s) => s.id === senderPreset)?.value || "Ondar Support <support@ondar.ng>";

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setIsAuthenticated(true);
        setPassword("");
        router.refresh();
      } else {
        setLoginError(data.error || "Invalid admin passcode.");
      }
    } catch {
      setLoginError("Network error. Please try again.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handlePresetChange = (id: string) => {
    setPresetId(id);
    const preset = ADMIN_EMAIL_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setSubject(preset.subject);
    setHeading(preset.heading);
    setBody(preset.body);
    setCtaLabel(preset.ctaLabel);
    setCtaUrl(preset.ctaUrl);
    setResultMsg(null);
    setConfirmBroadcast(false);
  };

  const targetCount = useMemo(() => {
    const now = new Date();
    if (audience === "selected") return selectedIds.length;
    return merchants.filter((m) => {
      if (!m.email || !m.email.includes("@")) return false;
      if (audience === "completed") return m.onboardingState === "COMPLETED";
      if (audience === "in_progress") return m.onboardingState !== "COMPLETED";
      if (audience === "trial") return computeBillingBannerState(m, now).status === "TRIAL";
      if (audience === "paid") return computeBillingBannerState(m, now).status === "ACTIVE";
      if (audience === "expired") {
        const st = computeBillingBannerState(m, now).status;
        return st === "GRACE" || st === "EXPIRED";
      }
      return true;
    }).length;
  }, [audience, merchants, selectedIds]);

  const filteredMerchantOptions = useMemo(() => {
    const q = merchantFilter.trim().toLowerCase();
    if (!q) return merchants;
    return merchants.filter(
      (m) =>
        m.email.toLowerCase().includes(q) ||
        m.business?.name?.toLowerCase().includes(q) ||
        m.business?.slug?.toLowerCase().includes(q)
    );
  }, [merchants, merchantFilter]);

  const previewEmail = useMemo(() => {
    const firstSelected = selectedIds.length > 0
      ? merchants.find((m) => m.id === selectedIds[0])
      : undefined;
    return buildAdminBroadcastEmail({
      subject: subject || "Subject preview",
      heading,
      body: body || "Your message will appear here...",
      ctaLabel,
      ctaUrl,
      storeName: firstSelected?.business?.name || "Ada's Edit",
      storeUrl: firstSelected?.business?.slug
        ? `https://${firstSelected.business.slug}.ondar.ng`
        : "https://adas-edit.ondar.ng",
    });
  }, [subject, heading, body, ctaLabel, ctaUrl, selectedIds, merchants]);

  const insertToken = (token: string) => {
    setBody((prev) => (prev ? `${prev} ${token}` : token));
  };

  const toggleMerchant = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSendTest = async () => {
    setResultMsg(null);
    if (!subject.trim() || !body.trim()) {
      setResultMsg({ type: "error", text: "Subject and body are required." });
      return;
    }
    if (!resolvedFromEmail) {
      setResultMsg({ type: "error", text: "Enter a sender email address." });
      return;
    }
    if (!testEmail.trim() || !testEmail.includes("@")) {
      setResultMsg({ type: "error", text: "Enter a valid test email address." });
      return;
    }
    setIsSendingTest(true);
    try {
      const res = await fetch("/api/admin/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "test",
          testEmail: testEmail.trim(),
          fromEmail: resolvedFromEmail,
          replyTo: replyTo.trim() || ONDAR_SUPPORT_EMAIL,
          subject,
          heading,
          body,
          ctaLabel,
          ctaUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setResultMsg({
          type: "success",
          text: `Test email sent to ${testEmail.trim()} from ${resolvedFromEmail}.`,
        });
      } else {
        setResultMsg({ type: "error", text: data.error || "Failed to send test email." });
      }
    } catch {
      setResultMsg({ type: "error", text: "Network error sending test email." });
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleSendBroadcast = async () => {
    setResultMsg(null);
    if (!subject.trim() || !body.trim()) {
      setResultMsg({ type: "error", text: "Subject and body are required." });
      return;
    }
    if (!resolvedFromEmail) {
      setResultMsg({ type: "error", text: "Enter a sender email address." });
      return;
    }
    if (targetCount === 0) {
      setResultMsg({ type: "error", text: "No merchants match the selected audience." });
      return;
    }
    setIsSendingBroadcast(true);
    try {
      const res = await fetch("/api/admin/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "broadcast",
          audience,
          merchantIds: audience === "selected" ? selectedIds : undefined,
          fromEmail: resolvedFromEmail,
          replyTo: replyTo.trim() || ONDAR_SUPPORT_EMAIL,
          subject,
          heading,
          body,
          ctaLabel,
          ctaUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setConfirmBroadcast(false);
        setResultMsg({
          type: data.failedCount > 0 ? "error" : "success",
          text:
            data.failedCount > 0
              ? `Sent to ${data.sentCount} of ${data.totalTargeted} merchants (${data.failedCount} failed).`
              : `Email sent to ${data.sentCount} merchant${data.sentCount === 1 ? "" : "s"} from ${resolvedFromEmail}.`,
        });
      } else {
        setResultMsg({ type: "error", text: data.error || "Broadcast failed." });
      }
    } catch {
      setResultMsg({ type: "error", text: "Network error sending broadcast." });
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-neutral-950 flex flex-col justify-center items-center px-4 py-12 text-white">
        <div className="w-full max-w-md bg-neutral-900/90 border border-neutral-800 rounded-3xl p-8 shadow-2xl space-y-6">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[#00A859]">
              <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Ondar Admin Email</h1>
              <p className="text-xs text-neutral-400">Enter admin passcode to continue</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Admin passcode"
                autoFocus
                required
                className="w-full h-12 bg-neutral-800/80 border border-neutral-700/80 rounded-2xl pl-10 pr-4 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#00A859]"
              />
            </div>

            {loginError && (
              <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs rounded-xl p-3 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoggingIn || !password}
              className="w-full h-12 bg-[#00A859] hover:bg-[#00924c] disabled:opacity-50 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoggingIn ? <RotateCw className="w-4 h-4 animate-spin" /> : null}
              <span>{isLoggingIn ? "Verifying..." : "Unlock Email Studio"}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 pb-20">
      <header className="sticky top-0 z-30 bg-neutral-900/85 backdrop-blur-md border-b border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-xs font-bold text-neutral-200 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Admin</span>
            </Link>
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#00A859]" />
              <h1 className="text-sm font-black text-white">Merchant Email Studio</h1>
            </div>
          </div>
          <span className="text-xs text-neutral-400 font-medium">
            {merchants.length} merchants loaded
          </span>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {resultMsg && (
          <div
            className={`rounded-2xl px-4 py-3 text-xs font-semibold flex items-center gap-2 border ${
              resultMsg.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-rose-500/10 border-rose-500/30 text-rose-300"
            }`}
          >
            {resultMsg.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{resultMsg.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Composer */}
          <div className="lg:col-span-7 bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 space-y-4">
            {/* Sender & Reply-To */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  From (Sender Email)
                </label>
                <select
                  value={senderPreset}
                  onChange={(e) => setSenderPreset(e.target.value)}
                  className="w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs font-semibold text-white focus:outline-none focus:border-[#00A859]"
                >
                  {SENDER_PRESETS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                {senderPreset === "custom" && (
                  <input
                    type="text"
                    value={customFromEmail}
                    onChange={(e) => setCustomFromEmail(e.target.value)}
                    placeholder="e.g. Ondar Team <team@ondar.ng>"
                    className="mt-2 w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00A859]"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Reply-To Address
                </label>
                <input
                  type="email"
                  value={replyTo}
                  onChange={(e) => setReplyTo(e.target.value)}
                  placeholder="support@ondar.ng"
                  className="w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00A859]"
                />
              </div>
            </div>

            {/* Template & Audience */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Template Preset
                </label>
                <select
                  value={presetId}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs font-semibold text-white focus:outline-none focus:border-[#00A859]"
                >
                  {ADMIN_EMAIL_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Audience ({targetCount} matched)
                </label>
                <select
                  value={audience}
                  onChange={(e) => {
                    setAudience(e.target.value as AdminEmailAudience);
                    setConfirmBroadcast(false);
                  }}
                  className="w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs font-semibold text-white focus:outline-none focus:border-[#00A859]"
                >
                  <option value="all">All merchants</option>
                  <option value="completed">Completed onboarding</option>
                  <option value="in_progress">In-progress onboarding</option>
                  <option value="trial">Active trial</option>
                  <option value="paid">Active paid plan</option>
                  <option value="expired">Grace / Expired</option>
                  <option value="selected">Specific merchants</option>
                </select>
              </div>
            </div>

            {audience === "selected" && (
              <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-neutral-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#00A859]" />
                    Select recipients ({selectedIds.length})
                  </span>
                  <input
                    type="text"
                    value={merchantFilter}
                    onChange={(e) => setMerchantFilter(e.target.value)}
                    placeholder="Filter by name or email..."
                    className="h-8 bg-neutral-900 border border-neutral-800 rounded-lg px-2.5 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00A859]"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto divide-y divide-neutral-800/60">
                  {filteredMerchantOptions.map((m) => {
                    const checked = selectedIds.includes(m.id);
                    return (
                      <label
                        key={m.id}
                        className="flex items-center gap-2.5 py-1.5 px-1 text-xs cursor-pointer hover:bg-neutral-900/70 rounded"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMerchant(m.id)}
                          className="rounded border-neutral-700 text-[#00A859] focus:ring-[#00A859]"
                        />
                        <span className="font-semibold text-white truncate">
                          {m.business?.name || "Unnamed Store"}
                        </span>
                        <span className="text-neutral-400 truncate">{m.email}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Email subject line..."
                className="w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                Heading (optional)
              </label>
              <input
                type="text"
                value={heading}
                onChange={(e) => setHeading(e.target.value)}
                placeholder="Bold heading inside the email..."
                className="w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  Message Body
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => insertToken("{{storeName}}")}
                    className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-[10px] font-mono text-emerald-300 cursor-pointer"
                  >
                    +{"{{storeName}}"}
                  </button>
                  <button
                    type="button"
                    onClick={() => insertToken("{{storeUrl}}")}
                    className="px-2 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-[10px] font-mono text-emerald-300 cursor-pointer"
                  >
                    +{"{{storeUrl}}"}
                  </button>
                </div>
              </div>
              <textarea
                rows={8}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your message. Separate paragraphs with a blank line."
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00A859] leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Button Label (optional)
                </label>
                <input
                  type="text"
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  placeholder="e.g. Open Dashboard"
                  className="w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00A859]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Button URL (optional)
                </label>
                <input
                  type="url"
                  value={ctaUrl}
                  onChange={(e) => setCtaUrl(e.target.value)}
                  placeholder="https://ondar.ng/dashboard"
                  className="w-full h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00A859]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1">
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="Test email address..."
                  className="flex-1 min-w-0 h-10 bg-neutral-950 border border-neutral-800 rounded-xl px-3 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#00A859]"
                />
                <button
                  type="button"
                  disabled={isSendingTest}
                  onClick={handleSendTest}
                  className="h-10 px-3.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  <FlaskConical className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isSendingTest ? "Sending..." : "Send Test"}</span>
                </button>
              </div>

              {!confirmBroadcast ? (
                <button
                  type="button"
                  disabled={targetCount === 0 || isSendingBroadcast}
                  onClick={() => setConfirmBroadcast(true)}
                  className="h-10 px-4 rounded-xl bg-[#00A859] hover:bg-[#00924c] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send to {targetCount} merchant{targetCount === 1 ? "" : "s"}</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSendingBroadcast}
                    onClick={handleSendBroadcast}
                    className="h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-black inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <span>{isSendingBroadcast ? "Sending..." : `Confirm Send (${targetCount})`}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSendingBroadcast}
                    onClick={() => setConfirmBroadcast(false)}
                    className="h-10 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Preview */}
          <div className="lg:col-span-5 bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 space-y-3 h-fit">
            <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#00A859]" />
              Live Email Preview
            </span>
            <div className="rounded-2xl border border-neutral-800 bg-white overflow-hidden">
              <div className="px-3.5 py-2 bg-neutral-100 border-b border-neutral-200 text-[11px] text-neutral-600 space-y-0.5">
                <div className="truncate">
                  <strong className="text-neutral-900">From:</strong> {resolvedFromEmail || "—"}
                </div>
                <div className="truncate">
                  <strong className="text-neutral-900">Reply-To:</strong> {replyTo || ONDAR_SUPPORT_EMAIL}
                </div>
                <div className="truncate">
                  <strong className="text-neutral-900">Subject:</strong> {previewEmail.subject}
                </div>
              </div>
              <iframe
                title="Email preview"
                sandbox=""
                srcDoc={previewEmail.html}
                className="w-full h-[480px] bg-neutral-50 border-0"
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
