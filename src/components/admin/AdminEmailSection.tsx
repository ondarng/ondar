"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Mail,
  Send,
  Eye,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Users,
} from "lucide-react";
import { ADMIN_EMAIL_PRESETS, buildAdminBroadcastEmail } from "@/lib/adminEmailTemplates";
import { computeBillingBannerState } from "@/lib/billingBanner";
import type { AdminEmailAudience } from "@/app/api/admin/email/route";

export interface AdminEmailMerchantOption {
  id: string;
  email: string;
  onboardingState: string;
  plan: string;
  trialEndsAt: string | null;
  paidUntil: string | null;
  business: {
    name: string;
    slug: string;
  } | null;
}

export function AdminEmailSection({
  merchants,
  openRequest,
  sectionRef,
}: {
  merchants: AdminEmailMerchantOption[];
  openRequest?: { nonce: number; merchantId?: string | null } | null;
  sectionRef?: React.RefObject<HTMLElement | null>;
}) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!openRequest) return;
    setIsOpen(true);
    setConfirmBroadcast(false);
    setResultMsg(null);
    if (openRequest.merchantId) {
      setAudience("selected");
      setSelectedIds([openRequest.merchantId]);
    }
  }, [openRequest]);
  const [presetId, setPresetId] = useState(ADMIN_EMAIL_PRESETS[0].id);
  const [audience, setAudience] = useState<AdminEmailAudience>("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [merchantFilter, setMerchantFilter] = useState("");

  const [subject, setSubject] = useState(ADMIN_EMAIL_PRESETS[0].subject);
  const [heading, setHeading] = useState(ADMIN_EMAIL_PRESETS[0].heading);
  const [body, setBody] = useState(ADMIN_EMAIL_PRESETS[0].body);
  const [ctaLabel, setCtaLabel] = useState(ADMIN_EMAIL_PRESETS[0].ctaLabel);
  const [ctaUrl, setCtaUrl] = useState(ADMIN_EMAIL_PRESETS[0].ctaUrl);

  const [showPreview, setShowPreview] = useState(true);
  const [testEmail, setTestEmail] = useState("");
  const [confirmBroadcast, setConfirmBroadcast] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [resultMsg, setResultMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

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
    return buildAdminBroadcastEmail({
      subject: subject || "Subject preview",
      heading,
      body: body || "Your message will appear here...",
      ctaLabel,
      ctaUrl,
      storeName: "Ada's Edit",
      storeUrl: "https://adas-edit.ondar.ng",
    });
  }, [subject, heading, body, ctaLabel, ctaUrl]);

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
          subject,
          heading,
          body,
          ctaLabel,
          ctaUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setResultMsg({ type: "success", text: `Test email sent to ${testEmail.trim()}.` });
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
              : `Email sent to ${data.sentCount} merchant${data.sentCount === 1 ? "" : "s"}.`,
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

  return (
    <section ref={sectionRef as React.RefObject<HTMLElement>} className="bg-neutral-900 border border-neutral-800 rounded-3xl overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-neutral-800/40 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#00A859]/15 border border-[#00A859]/30 text-[#00A859] flex items-center justify-center">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-black text-white">Merchant Support &amp; Broadcast Email</h2>
            <p className="text-xs text-neutral-400">
              Compose custom emails or pick a template, preview HTML, test, and send to targeted merchants.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-neutral-400">
          <span>{isOpen ? "Hide" : "Compose"}</span>
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {isOpen && (
        <div className="border-t border-neutral-800 p-5 space-y-5">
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
            <div className="lg:col-span-7 space-y-4">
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
                  <div className="max-h-40 overflow-y-auto divide-y divide-neutral-800/60">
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
                  rows={7}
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

              {/* Send Test & Broadcast Actions */}
              <div className="pt-2 border-t border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
            <div className="lg:col-span-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#00A859]" />
                  Live Email Preview
                </span>
                <button
                  type="button"
                  onClick={() => setShowPreview((v) => !v)}
                  className="text-[11px] font-semibold text-neutral-400 hover:text-white cursor-pointer"
                >
                  {showPreview ? "Hide" : "Show"}
                </button>
              </div>
              {showPreview && (
                <div className="rounded-2xl border border-neutral-800 bg-white overflow-hidden">
                  <div className="px-3.5 py-2 bg-neutral-100 border-b border-neutral-200 text-[11px] text-neutral-600 truncate">
                    <strong className="text-neutral-900">Subject:</strong> {previewEmail.subject}
                  </div>
                  <iframe
                    title="Email preview"
                    sandbox=""
                    srcDoc={previewEmail.html}
                    className="w-full h-[380px] bg-neutral-50 border-0"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
