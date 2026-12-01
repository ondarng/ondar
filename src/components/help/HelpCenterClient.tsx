"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  HelpCircle,
  Search,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import { OndarLogo } from "@/components/OndarLogo";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { HELP_ARTICLES, type HelpArticle } from "@/lib/helpArticles";
import { ONDAR_SUPPORT_DISPLAY_PHONE, ONDAR_SUPPORT_WHATSAPP } from "@/lib/constants";

const CATEGORIES: Array<"All" | HelpArticle["category"]> = [
  "All",
  "Account & Login",
  "Products",
  "Payments",
  "Orders & Shipping",
  "Promos & CRM",
];

export function HelpCenterClient({ initialTopic }: { initialTopic?: string }) {
  const defaultCategory: "All" | HelpArticle["category"] =
    initialTopic === "login" || initialTopic === "signup" ? "Account & Login" : "All";
  const defaultOpenId =
    initialTopic === "login"
      ? "login-troubleshoot"
      : initialTopic === "signup"
      ? "signup-create-shop"
      : HELP_ARTICLES[0]?.id || null;

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"All" | HelpArticle["category"]>(
    defaultCategory
  );
  const [openId, setOpenId] = useState<string | null>(defaultOpenId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HELP_ARTICLES.filter((art) => {
      if (selectedCategory !== "All" && art.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        art.title.toLowerCase().includes(q) ||
        art.summary.toLowerCase().includes(q) ||
        art.category.toLowerCase().includes(q) ||
        art.steps.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [search, selectedCategory]);

  const supportWaUrl = `https://wa.me/${ONDAR_SUPPORT_WHATSAPP}?text=${encodeURIComponent(
    "Hello Ondar Support, I need help with my account/store."
  )}`;

  return (
    <main className="min-h-screen bg-[#FDFDFD] text-neutral-900 px-4 py-6 pb-16 antialiased">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex items-center justify-between pb-4 border-b border-neutral-100">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-9 h-9 rounded-full bg-white border border-neutral-200 flex items-center justify-center text-neutral-700 hover:bg-neutral-50"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <OndarLogo />
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/academy"
              className="px-3 py-1.5 rounded-xl border border-[#00A859]/30 bg-[#F0FDF4] text-xs font-bold text-[#007A41] hover:bg-[#DCFCE7]"
            >
              Ondar Academy
            </Link>
            <Link
              href="/login"
              className="px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="px-3 py-1.5 rounded-xl bg-[#00A859] hover:bg-[#00964E] text-xs font-bold text-white"
            >
              Create shop
            </Link>
          </div>
        </header>

        {/* Hero */}
        <section className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F8EF] text-[#007A41] text-[11px] font-bold">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Ondar Help Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-900">
            How can we help you today?
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500">
            Guides for signing up, logging in, adding products, taking bank transfers, and running promos.
          </p>
        </section>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search help articles (e.g. password, bank transfer, promo, slug)..."
            className="w-full h-12 pl-10 pr-4 rounded-2xl border border-neutral-200 bg-white text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#00A859] shadow-2xs"
          />
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? "bg-neutral-900 text-white border-neutral-900"
                  : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Articles List */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center space-y-2">
            <p className="text-sm font-bold text-neutral-900">No matching articles</p>
            <p className="text-xs text-neutral-500">
              Try another keyword or chat with our support team on WhatsApp below.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((art) => {
              const isOpen = openId === art.id;
              return (
                <div
                  key={art.id}
                  className="bg-white border border-neutral-200/90 rounded-2xl overflow-hidden shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : art.id)}
                    className="w-full text-left p-4 flex items-start justify-between gap-3 hover:bg-neutral-50/70 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#00A859]">
                        {art.category}
                      </span>
                      <h2 className="text-sm font-bold text-neutral-900 mt-0.5">{art.title}</h2>
                      <p className="text-xs text-neutral-500 mt-0.5">{art.summary}</p>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-neutral-400 shrink-0 mt-1 transition-transform ${
                        isOpen ? "rotate-180 text-neutral-800" : ""
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-2 border-t border-neutral-100 bg-neutral-50/50 space-y-3">
                      <ol className="space-y-2">
                        {art.steps.map((step, idx) => (
                          <li key={idx} className="flex items-start gap-2.5 text-xs text-neutral-700 leading-relaxed">
                            <span className="w-5 h-5 rounded-full bg-[#E8F8EF] text-[#007A41] font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>

                      {art.tip && (
                        <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-start gap-2 text-xs text-[#065F46]">
                          <CheckCircle2 className="w-4 h-4 text-[#00A859] shrink-0 mt-0.5" />
                          <span>
                            <strong>Tip:</strong> {art.tip}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Direct Support Card */}
        <section className="rounded-3xl bg-neutral-900 text-white p-5 space-y-3">
          <div>
            <h3 className="text-base font-extrabold">Still need help?</h3>
            <p className="text-xs text-neutral-300 mt-0.5">
              Our team is available on WhatsApp ({ONDAR_SUPPORT_DISPLAY_PHONE}) to help you get set up.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <a
              href={supportWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 h-11 rounded-xl bg-[#00A859] hover:bg-[#00964E] text-white font-bold text-xs flex items-center justify-center gap-2"
            >
              <WhatsAppIcon className="w-4 h-4" />
              <span>Chat on WhatsApp Support</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={`tel:${ONDAR_SUPPORT_DISPLAY_PHONE.replace(/\s+/g, "")}`}
              className="h-11 px-4 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white font-bold text-xs flex items-center justify-center"
            >
              Call {ONDAR_SUPPORT_DISPLAY_PHONE}
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
