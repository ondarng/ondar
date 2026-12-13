"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CONFIG } from "@/lib/config";
import { buildRegisterHref } from "@/lib/utm";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Copy,
  FileSpreadsheet,
  Landmark,
  Link2,
  MapPin,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
  Zap,
} from "lucide-react";
import { OndarLogo } from "@/components/OndarLogo";
import { StorefrontPreviewFrame } from "@/components/landing/StorefrontPreviewFrame";
import { LiveAppDemo } from "@/components/landing/LiveAppDemo";
import { AnalyticsPreviewFrame } from "@/components/landing/AnalyticsPreviewFrame";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { XIcon } from "@/components/icons/XIcon";
import { InstagramIcon, TikTokIcon } from "@/components/storefront/StorefrontSocialLinks";

const ONDAR_SUPPORT_WHATSAPP = "2347070911530";
const WHATSAPP_SUPPORT_URL = `https://wa.me/${ONDAR_SUPPORT_WHATSAPP}?text=${encodeURIComponent(
  "Hello Ondar team, I sell on social media and I want to set up my shop."
)}`;

type TemplateFilter = "all" | "fashion" | "luxe" | "electronics" | "food" | "universal";

export default function LandingPage() {
  const router = useRouter();
  const [showMoreShowcase, setShowMoreShowcase] = useState(false);
  const [activeTemplateFilter, setActiveTemplateFilter] = useState<TemplateFilter>("all");
  const [copiedHeroAcc, setCopiedHeroAcc] = useState(false);
  const [copiedBankCard, setCopiedBankCard] = useState(false);
  const [claimSlug, setClaimSlug] = useState("");
  const [registerHref, setRegisterHref] = useState("/register");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setRegisterHref(buildRegisterHref(window.location.search, document.referrer));
    }
  }, []);

  const toggleFaq = (idx: number) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  const handleCopyHero = () => {
    setCopiedHeroAcc(true);
    setTimeout(() => setCopiedHeroAcc(false), 1800);
  };

  const handleCopyBank = () => {
    setCopiedBankCard(true);
    setTimeout(() => setCopiedBankCard(false), 1800);
  };

  const handleClaimSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = claimSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    const search = typeof window !== "undefined" ? window.location.search : "";
    const ref = typeof document !== "undefined" ? document.referrer : "";
    router.push(buildRegisterHref(search, ref, cleaned ? { slug: cleaned } : undefined));
  };

  const faqs = [
    {
      q: "Where does my customers' money go?",
      a: "Straight to your bank account.",
    },
    {
      q: "What happens after 14 days?",
      a: `Pay ₦${CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")} by bank transfer to keep your store live. Your store stays live for a ${CONFIG.GRACE_DAYS}-day grace period after your trial ends, and your data is always yours to export.`,
    },
    {
      q: "Can I cancel?",
      a: "Yes, any time. There is no lock-in or cancellation fee.",
    },
    {
      q: "Who is Ondar for?",
      a: "Sellers who run everything alone — taking orders in DMs, tracking who has paid, and keeping up with customers and debts from their phone.",
    },
  ];

  const templateCards = [
    {
      id: "fashion" as const,
      label: "Fashion",
      subtitle: "Editorial portrait grid & category stories",
      storeName: "AMARA STUDIO",
      slug: "amarastudio.ondar.ng",
      theme: "fashion",
      accent: "bg-neutral-900 text-white",
      itemTitle: "Oversized Cotton Tee",
      itemPrice: "₦18,500",
      badge: "Only 2 left",
      cta: "Shop look",
      image: "/demo/shirt.jpg",
    },
    {
      id: "electronics" as const,
      label: "Electronics",
      subtitle: "Spec-driven dark UI & variant stock",
      storeName: "PLUGGED.NG",
      slug: "plugged.ondar.ng",
      theme: "dark",
      accent: "bg-[#38BDF8] text-slate-950",
      itemTitle: "Studio ANC Headphones",
      itemPrice: "₦145,000",
      badge: "In stock · 6 left",
      cta: "View specs",
      image: null,
    },
    {
      id: "food" as const,
      label: "Food & Dining",
      subtitle: "Rapid menu ordering & quantity steppers",
      storeName: "MAMA'S KITCHEN",
      slug: "mamaskitchen.ondar.ng",
      theme: "warm",
      accent: "bg-[#BA3C1D] text-white",
      itemTitle: "Smoky Jollof & Plantain Bowl",
      itemPrice: "₦8,500",
      badge: "Fresh daily",
      cta: "Order now",
      image: null,
    },
    {
      id: "luxe" as const,
      label: "Luxe Fashion",
      subtitle: "Boutique lookbook & concierge WhatsApp styling",
      storeName: "MAISON KENDRA",
      slug: "maisonkendra.ondar.ng",
      theme: "luxe",
      accent: "bg-[#141414] text-white",
      itemTitle: "Structured Leather Tote",
      itemPrice: "₦80,500",
      badge: "Limited piece",
      cta: "Acquire",
      image: "/demo/tote.jpg",
    },
    {
      id: "universal" as const,
      label: "Universal",
      subtitle: "Clean high-legibility layout for any product catalog",
      storeName: "DAILY FINDS",
      slug: "dailyfinds.ondar.ng",
      theme: "universal",
      accent: "bg-[#00A859] text-white",
      itemTitle: "Everyday Essentials Pack",
      itemPrice: "₦14,500",
      badge: "In stock",
      cta: "Buy Now",
      image: "/demo/shirt.jpg",
    },
  ];

  const filteredTemplates =
    activeTemplateFilter === "all"
      ? templateCards.slice(0, 3)
      : templateCards.filter((t) => t.id === activeTemplateFilter);

  return (
    <div className="min-h-screen bg-[#FDFDFD] text-[#171717] antialiased selection:bg-[#00A859]/20 selection:text-[#006B3A]">
      {/* =================================================================== */}
      {/* 1. STICKY TOP NAVBAR */}
      {/* =================================================================== */}
      <header className="sticky top-0 z-50 bg-[#FDFDFD]/95 backdrop-blur-md border-b border-neutral-100">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center select-none hover:opacity-90 transition-opacity">
            <OndarLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-neutral-600">
            <a href="#how-it-works" className="hover:text-neutral-950 transition-colors">
              How it works
            </a>
            <a href="#features" className="hover:text-neutral-950 transition-colors">
              Features
            </a>
            <a href="#templates" className="hover:text-neutral-950 transition-colors">
              Templates
            </a>
            <a href="#analytics" className="hover:text-neutral-950 transition-colors">
              Analytics
            </a>
            <a href="#faq" className="hover:text-neutral-950 transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-xs sm:text-sm font-bold text-neutral-700 hover:text-neutral-950 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href={registerHref}
              className="px-4 py-2.5 rounded-xl bg-[#171717] hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-xs active:scale-[0.98]"
            >
              <span>Create your store</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* =================================================================== */}
        {/* 2. HERO SECTION (2-Column Desktop Split) */}
        {/* =================================================================== */}
        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-10 pb-16 lg:pt-14 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column */}
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E8F8EF] border border-[#A7F3D0]/70 text-[#007A41] text-[11px] font-extrabold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00A859]" />
                <span>Built for social sellers</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-black tracking-tight text-neutral-950 leading-[1.05]">
                Run your whole business from your phone.
              </h1>

              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed max-w-lg">
                Ondar is the tool for sellers who do everything alone: a store link, every order, every customer, and who still owes you, all in one place.
              </p>

              <div className="pt-1 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                <Link
                  href={registerHref}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#008751] hover:bg-[#006B3A] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-all shadow-sm active:scale-[0.98]"
                >
                  <span>Start free</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={WHATSAPP_SUPPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-white hover:bg-neutral-50 border border-neutral-200 text-neutral-800 font-bold text-sm inline-flex items-center justify-center gap-2 transition-all"
                >
                  <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                  <span>Chat with us on WhatsApp</span>
                </a>
              </div>

              <p className="text-xs text-neutral-500 font-medium">
                Founding-member price: ₦{CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")} a month. {CONFIG.TRIAL_DAYS} days free, no card needed. No commission on your sales.
              </p>

              <div className="pt-4 border-t border-neutral-200/80 space-y-2 max-w-md">
                <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                  Share one link on all of them
                </p>
                <div className="flex items-center gap-4 flex-wrap text-xs font-bold text-neutral-700">
                  <span className="inline-flex items-center gap-1.5">
                    <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                    <span>WhatsApp</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <InstagramIcon className="w-4 h-4 text-[#E1306C]" />
                    <span>Instagram</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <TikTokIcon className="w-3.5 h-3.5 text-neutral-900" />
                    <span>TikTok</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <XIcon className="w-3.5 h-3.5 text-neutral-900" />
                    <span>X</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column — Layered Storefront & Checkout Mockup */}
            <div className="lg:col-span-6 relative">
              <div className="bg-[#EBF2EC] rounded-[32px] p-6 sm:p-8 border border-[#D4E6D8] relative overflow-visible">
                <div className="flex justify-end">
                  {/* Live Original Fashion Storefront Screen inside Phone Bezel */}
                  <div className="w-full max-w-[330px] rounded-[28px] bg-white p-2 border border-neutral-200/90 shadow-xl">
                    <StorefrontPreviewFrame templateId="fashion" heightClass="h-[400px]" />
                  </div>
                </div>

                {/* Overlapping Floating Checkout Card (Authentic Step 4 Ready to Pay UI) */}
                <div className="sm:absolute sm:left-5 sm:bottom-12 mt-4 sm:mt-0 w-full sm:w-[262px] bg-white rounded-2xl border border-neutral-200 shadow-2xl p-4 space-y-2.5 z-10">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#92400E] text-[9px] font-bold">
                      Awaiting payment
                    </span>
                    <span className="text-[9px] font-semibold text-neutral-400">Sample data &bull; #OND-1048</span>
                  </div>
                  <div>
                    <p className="text-[10px] text-neutral-500">Locked amount to pay</p>
                    <p className="text-2xl font-black tracking-tight text-neutral-950">
                      ₦101,000
                    </p>
                    <p className="text-[9px] font-semibold text-[#00A859]">
                      Products: ₦99,000 &bull; Delivery: ₦2,000
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-[10px] bg-[#FEF3C7]/60 border border-[#FDE68A] text-[#92400E] px-2.5 py-1.5 rounded-lg font-bold">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Stock reserved
                    </span>
                    <span>{CONFIG.HOLD_HOURS - 1}h 58m left</span>
                  </div>
                  <div className="pt-1 border-t border-neutral-100 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-neutral-400">Direct Bank Transfer &bull; Moniepoint</p>
                      <p className="text-xs font-bold text-neutral-900">0123456789</p>
                      <p className="text-[10px] text-neutral-500">Amara Studio</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyHero}
                      className="px-2 py-1 rounded-lg bg-[#E8F8EF] text-[#008751] text-[10px] font-bold cursor-pointer hover:bg-[#D1F2E0] transition-colors"
                    >
                      {copiedHeroAcc ? "Copied ✓" : "Copy"}
                    </button>
                  </div>
                </div>

                {/* Bottom Trust Pill */}
                <div className="mt-4 sm:mt-6 flex justify-center sm:justify-start sm:pl-4">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-neutral-200/90 shadow-sm text-[11px] font-bold text-neutral-800">
                    <span className="w-2 h-2 rounded-full bg-[#00A859]" />
                    <span>{CONFIG.HOLD_HOURS}h stock lock prevents double-selling</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================== */}
        {/* 3. DARK VALUE STRIP */}
        {/* =================================================================== */}
        <section className="bg-[#141715] text-white border-y border-neutral-800">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-7 grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6">
            <div className="space-y-1 pb-5 border-b border-neutral-800 md:pb-0 md:border-b-0">
              <p className="text-sm font-bold text-white">One link. Every social channel.</p>
              <p className="text-xs text-neutral-400">
                Shareable across Instagram bio, WhatsApp status, TikTok &amp; X.
              </p>
            </div>
            <div className="space-y-1 pb-5 border-b border-neutral-800 md:pb-0 md:border-b-0 md:border-l md:border-neutral-800 md:pl-6">
              <p className="text-sm font-bold text-white">Your stock stays in sync.</p>
              <p className="text-xs text-neutral-400">
                Automatically reserved for {CONFIG.HOLD_HOURS} hours at checkout. No double-selling.
              </p>
            </div>
            <div className="space-y-1 md:border-l md:border-neutral-800 md:pl-6">
              <p className="text-sm font-bold text-white">Your money goes to you.</p>
              <p className="text-xs text-neutral-400">
                Direct bank transfers to your own account. No middleman holding your money.
              </p>
            </div>
          </div>
        </section>

        {/* =================================================================== */}
        {/* 4. 3 JOBS & HOW IT WORKS */}
        {/* =================================================================== */}
        <section id="how-it-works" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-20 space-y-12">
          <div className="space-y-6">
            <div className="space-y-2 max-w-xl">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#008751]">
                Built for solo sellers
              </p>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-950">
                Three jobs. One app.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-3xl bg-white border border-neutral-200/90 p-6 space-y-2.5 shadow-2xs">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#E8F8EF] text-[#008751] text-[10px] font-bold uppercase tracking-wider">
                  1. Sell
                </span>
                <h3 className="text-lg font-black text-neutral-950">Sell without double-selling.</h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Share one link. Customers order, you never double-sell the last item.
                </p>
              </div>

              <div className="rounded-3xl bg-white border border-neutral-200/90 p-6 space-y-2.5 shadow-2xs">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#E8F8EF] text-[#008751] text-[10px] font-bold uppercase tracking-wider">
                  2. Track
                </span>
                <h3 className="text-lg font-black text-neutral-950">Every order in one list.</h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Every order, including the ones from DMs, in one list with payment status.
                </p>
              </div>

              <div className="rounded-3xl bg-white border border-neutral-200/90 p-6 space-y-2.5 shadow-2xs">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#E8F8EF] text-[#008751] text-[10px] font-bold uppercase tracking-wider">
                  3. Collect
                </span>
                <h3 className="text-lg font-black text-neutral-950">Collect what you are owed.</h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Record who owes you, take part payments, and send a WhatsApp reminder in one tap.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6 pt-4 border-t border-neutral-200/80">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#008751]">
                  How it works
                </p>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-950">
                  Three steps to go live.
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-3xl bg-white border border-neutral-200/90 p-6 flex flex-col justify-between space-y-6 shadow-2xs">
                <div className="space-y-2.5">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-[10px] font-bold uppercase tracking-wider">
                    Step 01
                  </span>
                  <h3 className="text-lg font-black text-neutral-950">Create your store (about 3 minutes)</h3>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Sign up, add your shop name, WhatsApp number, and bank details for direct transfers.
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-neutral-800">
                  <span>yourbrand.ondar.ng</span>
                  <Check className="w-4 h-4 text-[#00A859]" />
                </div>
              </div>

              <div className="rounded-3xl bg-white border border-neutral-200/90 p-6 flex flex-col justify-between space-y-6 shadow-2xs">
                <div className="space-y-2.5">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-[10px] font-bold uppercase tracking-wider">
                    Step 02
                  </span>
                  <h3 className="text-lg font-black text-neutral-950">Add your products</h3>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Add your items, prices, photos, and stock counts from your phone or upload via CSV.
                  </p>
                </div>
                <div className="rounded-xl border border-[#A7F3D0] bg-[#E8F8EF] px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#065F46]">Stock tracked automatically</p>
                    <p className="text-[11px] text-[#047857]">{CONFIG.HOLD_HOURS}-hour unpaid hold</p>
                  </div>
                  <span className="font-black text-[#065F46]">Live</span>
                </div>
              </div>

              <div className="rounded-3xl bg-white border border-neutral-200/90 p-6 flex flex-col justify-between space-y-6 shadow-2xs">
                <div className="space-y-2.5">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-[10px] font-bold uppercase tracking-wider">
                    Step 03
                  </span>
                  <h3 className="text-lg font-black text-neutral-950">Share your link and start recording orders</h3>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Drop your link in your bio or DMs, record walk-in and DM orders in your order list, and track who still owes you in the Debt Book.
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold text-[10px]">
                    Storefront &amp; DM orders
                  </span>
                  <span className="font-bold text-neutral-700">Tracked in one place</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================== */}
        {/* 5. CORE MOAT SECTION ("A proper shop. Minus the wahala.") */}
        {/* =================================================================== */}
        <section className="bg-[#F2F7F4] border-y border-[#E0ECE4] py-16 lg:py-20">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 space-y-10">
            <div className="space-y-2 max-w-xl">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#008751]">
                Built for real commerce
              </p>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-950">
                A proper shop. Minus the wahala.
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600">
                No more double-selling the last piece, and no waiting days to touch your money.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Card — Atomic Stock Holds */}
              <div className="bg-white rounded-3xl border border-neutral-200 p-7 sm:p-8 flex flex-col justify-between space-y-6 shadow-xs">
                <div className="space-y-3">
                  <span className="inline-block px-2.5 py-1 rounded-full bg-[#E8F8EF] text-[#007A41] text-[10px] font-extrabold uppercase tracking-wider">
                    Never sell the same item twice
                  </span>
                  <h3 className="text-2xl font-black tracking-tight text-neutral-950">
                    Never sell the same item twice.
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                    The moment a customer places an order, Ondar locks that item for <strong>{CONFIG.HOLD_HOURS} hours</strong> (including while payment is being verified). Expired unpaid orders auto-release.
                  </p>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-neutral-800">
                    <span>Vintage Leather Bag — Live Stock</span>
                    <span className="text-[#008751] text-[11px]">Synced</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-white rounded-xl border border-neutral-200/80 p-2.5">
                      <p className="text-[10px] text-neutral-500 font-semibold">On hand</p>
                      <p className="text-lg font-black text-neutral-950">5</p>
                    </div>
                    <div className="bg-amber-50 rounded-xl border border-amber-200/80 p-2.5">
                      <p className="text-[10px] text-amber-800 font-semibold">Reserved</p>
                      <p className="text-lg font-black text-amber-900">2</p>
                    </div>
                    <div className="bg-[#E8F8EF] rounded-xl border border-[#A7F3D0] p-2.5">
                      <p className="text-[10px] text-[#065F46] font-semibold">Available</p>
                      <p className="text-lg font-black text-[#008751]">3</p>
                    </div>
                  </div>
                </div>

                <p className="text-xs font-bold text-[#008751] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Fewer &ldquo;sorry, it&apos;s gone&rdquo; DMs</span>
                </p>
              </div>

              {/* Right Card — Direct to Bank */}
              <div className="bg-[#05472A] text-white rounded-3xl p-7 sm:p-8 flex flex-col justify-between space-y-6 shadow-md">
                <div className="space-y-3">
                  <span className="inline-block px-2.5 py-1 rounded-full bg-white/10 text-emerald-200 text-[10px] font-extrabold uppercase tracking-wider">
                    Your customers pay you directly
                  </span>
                  <h3 className="text-2xl font-black tracking-tight text-white">
                    Straight to your bank. Never held by Ondar.
                  </h3>
                  <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
                    Customers see your verified bank account at checkout with 1-tap copy and transfer directly to you. No waiting on payouts or middlemen.
                  </p>
                </div>

                <div className="rounded-2xl bg-white text-neutral-900 p-4 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-neutral-400 font-semibold">Sample data &bull; Exact order total</p>
                      <p className="text-2xl font-black text-neutral-950">₦32,000</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#E8F8EF] text-[#008751] text-[10px] font-extrabold uppercase">
                      Direct to merchant
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-neutral-100 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-neutral-900">0123456789 · Moniepoint</p>
                      <p className="text-[11px] text-neutral-500">Amara Studio</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyBank}
                      className="px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedBankCard ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>

                <p className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
                  <Landmark className="w-4 h-4" />
                  <span>Your bank alert, your money — immediately</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================== */}
        {/* 6. INTERACTIVE WALKTHROUGH + COLLAPSIBLE TEMPLATES & ANALYTICS */}
        {/* =================================================================== */}
        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 lg:py-16 space-y-8">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#008751]">
              Interactive Walkthrough
            </p>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-950">
              Test the customer &amp; seller flow.
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600">
              Click through the storefront, checkout, order tracking, and payment confirmation screens in this sandbox.
            </p>
          </div>
          <LiveAppDemo />

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => setShowMoreShowcase((prev) => !prev)}
              aria-expanded={showMoreShowcase}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold transition-colors cursor-pointer"
            >
              <span>{showMoreShowcase ? "Hide templates & analytics" : "See more: storefront templates & analytics"}</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showMoreShowcase ? "rotate-180" : ""}`} />
            </button>
          </div>
        </section>

        {showMoreShowcase && (
        <>
        <section id="templates" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 lg:py-16 space-y-8">
          <div className="space-y-3">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#008751]">
              5 industry templates
            </p>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-950">
              A storefront that looks like you.
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 max-w-xl">
              Pick a layout crafted for what you sell. Preview live and switch anytime without losing products or order history.
            </p>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 flex-wrap pt-2">
              {(
                [
                  { id: "all", label: "All Styles" },
                  { id: "universal", label: "Universal" },
                  { id: "fashion", label: "Fashion" },
                  { id: "luxe", label: "Luxe Fashion" },
                  { id: "electronics", label: "Electronics" },
                  { id: "food", label: "Food & Dining" },
                ] as const
              ).map((pill) => {
                const active = activeTemplateFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setActiveTemplateFilter(pill.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? "bg-[#171717] text-white"
                        : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3-Column Live Storefront Template Screens */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredTemplates.map((tpl) => (
              <div key={tpl.id} className="space-y-3">
                <StorefrontPreviewFrame templateId={tpl.id} heightClass="h-[340px]" />

                <div>
                  <h3 className="text-sm font-black text-neutral-950">{tpl.label}</h3>
                  <p className="text-xs text-neutral-500">{tpl.subtitle}</p>
                </div>
              </div>
            ))}
          </div>

          <div>
            <Link
              href={registerHref}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#008751] hover:underline"
            >
              <span>Preview all 5 templates live in your merchant dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

        </section>

        {/* =================================================================== */}
        {/* 7. DARK ANALYTICS SECTION ("Stop counting chats. Start counting sales.") */}
        {/* =================================================================== */}
        <section id="analytics" className="bg-[#141715] text-white py-16 lg:py-20">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-5 space-y-5">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#34D399]">
                Sales &amp; visit analytics
              </p>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                Stop counting chats.
                <br />
                Start counting sales.
              </h2>
              <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
                See exactly how many people visited your shop, which social channel brought them, and your real net profit after product costs.
              </p>

              <ul className="space-y-2.5 text-xs sm:text-sm text-neutral-200 pt-1">
                <li className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#00A859]/20 text-[#34D399] flex items-center justify-center flex-shrink-0">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span>Gross Revenue, COGS &amp; Net Profit tracking</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#00A859]/20 text-[#34D399] flex items-center justify-center flex-shrink-0">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span>Automatic attribution (Instagram, WhatsApp, TikTok, X)</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#00A859]/20 text-[#34D399] flex items-center justify-center flex-shrink-0">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span>Live conversion rate &amp; 1-click CSV export</span>
                </li>
              </ul>
            </div>

            {/* Right — Live Original Analytics Screen */}
            <div className="lg:col-span-7">
              <AnalyticsPreviewFrame />
            </div>
          </div>
        </section>
        </>
        )}

        {/* =================================================================== */}
        {/* 8. TOOLKIT GRID ("More than a storefront. Your shop's toolkit.") */}
        {/* =================================================================== */}
        <section id="features" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-20 space-y-10">
          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#008751]">
              Everything you need
            </p>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-950">
              More than a storefront. Your shop&apos;s toolkit.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: Link2,
                title: "Close custom deals in DMs",
                desc: "Generate private 24-hour stock-reserved checkout links with negotiated prices and seller notes for WhatsApp & IG buyers.",
              },
              {
                icon: MapPin,
                title: "Delivery on your terms",
                desc: "Set exact shipping fees by State and specific local Areas, or offer free store pickup with an interactive map.",
              },
              {
                icon: Users,
                title: "Remember every customer",
                desc: "Built-in Customer CRM automatically tracks buyer phone numbers, order frequency, and lifetime spend.",
              },
              {
                icon: Store,
                title: "In-person & walk-in sales",
                desc: "Record offline walk-in or manual DM sales alongside storefront orders so your stock counts stay up to date.",
              },
              {
                icon: FileSpreadsheet,
                title: "Sync your entire catalogue",
                desc: "Upload products via Bulk CSV or batch photo upload with live validation preview and privacy-toggled inventory value.",
              },
              {
                icon: Receipt,
                title: "Branded receipts & live alerts",
                desc: "Customers get live order tracking links and branded receipts with your logo, plus email alerts when orders land.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-[#F8F9FA] border border-neutral-200/80 p-6 space-y-3 hover:border-neutral-300 transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#E8F8EF] text-[#008751] flex items-center justify-center">
                    <Icon className="w-4 h-4 stroke-[2.2]" />
                  </div>
                  <h3 className="text-sm font-black text-neutral-950">{item.title}</h3>
                  <p className="text-xs text-neutral-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* =================================================================== */}
        {/* PRICING SECTION */}
        {/* =================================================================== */}
        <section id="pricing" className="border-t border-neutral-200/80 py-16 lg:py-20 bg-white">
          <div className="max-w-[900px] mx-auto px-5 sm:px-8">
            <div className="rounded-3xl border border-neutral-200 bg-[#F8F9FA] p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
              <div className="space-y-3 max-w-lg">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#008751]">
                  Pricing
                </p>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-950">
                  Founding-member price: ₦{CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")} a month.
                </h2>
                <ul className="space-y-1.5 text-sm text-neutral-700 font-medium">
                  <li>{CONFIG.TRIAL_DAYS} days free, no card needed.</li>
                  <li>No commission on your sales. Your customers pay you directly.</li>
                  <li>Founding members keep ₦{CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")} for {CONFIG.FOUNDING_LOCK_MONTHS} months.</li>
                </ul>
              </div>
              <div className="flex flex-col gap-3 min-w-[220px]">
                <Link
                  href={registerHref}
                  className="w-full px-6 py-3.5 rounded-xl bg-[#008751] hover:bg-[#006B3A] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-all shadow-sm"
                >
                  <span>Start free</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={WHATSAPP_SUPPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full px-5 py-3 rounded-xl bg-white hover:bg-neutral-50 border border-neutral-200 text-neutral-800 font-bold text-xs inline-flex items-center justify-center gap-2 transition-all"
                >
                  <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                  <span>Chat with us on WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================== */}
        {/* ABOUT / BUILT BY SECTION */}
        {/* =================================================================== */}
        <section id="about" className="border-t border-neutral-200/80 py-14 lg:py-16 bg-white">
          <div className="max-w-[900px] mx-auto px-5 sm:px-8 space-y-6">
            <div className="rounded-3xl border border-neutral-200 bg-[#F8F9FA] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div
                aria-label="Founder photo placeholder"
                className="w-16 h-16 rounded-2xl bg-neutral-200 border border-neutral-300 text-neutral-600 font-black text-lg flex items-center justify-center shrink-0"
              >
                CA
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#008751]">
                  Built by
                </p>
                <h2 className="text-lg font-black text-neutral-950">Caleb</h2>
                <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Building simple tools so solo Nigerian sellers can run their whole shop from one phone.
                </p>
              </div>
            </div>

            {CONFIG.TESTIMONIAL_QUOTE ? (
              <blockquote className="rounded-3xl border border-neutral-200 bg-white p-6 sm:p-8 space-y-2">
                <p className="text-sm sm:text-base font-medium text-neutral-900 leading-relaxed">
                  &ldquo;{CONFIG.TESTIMONIAL_QUOTE}&rdquo;
                </p>
                {CONFIG.TESTIMONIAL_AUTHOR && (
                  <footer className="text-xs font-bold text-neutral-500">
                    — {CONFIG.TESTIMONIAL_AUTHOR}
                  </footer>
                )}
              </blockquote>
            ) : null}
          </div>
        </section>

        {/* =================================================================== */}
        {/* 9. FAQ SECTION */}
        {/* =================================================================== */}
        <section id="faq" className="border-t border-neutral-200/80 py-16 lg:py-20 bg-[#FAFAFA]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-4">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#008751]">
                FAQ
              </p>
              <h2 className="text-3xl font-black tracking-tight text-neutral-950 leading-tight">
                Good questions.
                <br />
                Straight answers.
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                Everything you need to know before moving your business onto Ondar.
              </p>
              <a
                href={WHATSAPP_SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 sm:py-2.5 rounded-xl bg-[#171717] hover:bg-neutral-800 text-white text-xs font-bold transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                <span>Chat with us on WhatsApp</span>
              </a>
            </div>

            <div className="lg:col-span-8 divide-y divide-neutral-200 border-t border-b border-neutral-200">
              {faqs.map((faq) => (
                <div key={faq.q} className="py-4">
                  <h3 className="text-sm font-bold text-neutral-950">{faq.q}</h3>
                  <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed mt-2 pr-6">
                    {faq.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* =================================================================== */}
        {/* 10. FINAL GREEN CTA BANNER */}
        {/* =================================================================== */}
        <section className="bg-[#00A859] text-white py-14 lg:py-16">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-100">
                {CONFIG.TRIAL_DAYS} days free, no card needed
              </p>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                Run your whole business from your phone.
              </h2>
              <p className="text-xs sm:text-sm text-emerald-50/90 max-w-lg">
                Founding-member price: ₦{CONFIG.FOUNDING_PRICE_NAIRA.toLocaleString("en-NG")} a month (kept for {CONFIG.FOUNDING_LOCK_MONTHS} months). No commission on your sales. Your customers pay you directly.
              </p>
              <div className="pt-1 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
                <Link
                  href={registerHref}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#FFBF00] hover:bg-[#F2B500] text-neutral-950 font-black text-sm inline-flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98]"
                >
                  <span>Start free</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={WHATSAPP_SUPPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-white/15 hover:bg-white/20 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-all"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  <span>Chat with us on WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <form
                onSubmit={handleClaimSubmit}
                className="bg-white text-neutral-900 rounded-3xl p-6 shadow-xl space-y-3"
              >
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#008751]">
                  Claim your store link
                </p>
                <h3 className="text-lg font-black text-neutral-950">
                  Your brand. Open for business.
                </h3>
                <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 focus-within:border-[#00A859] focus-within:bg-white transition-colors">
                  <input
                    type="text"
                    value={claimSlug}
                    onChange={(e) => setClaimSlug(e.target.value)}
                    placeholder="yourbrand"
                    className="flex-1 min-w-0 bg-transparent text-xs font-bold text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                  />
                  <span className="text-xs font-bold text-neutral-400">.ondar.ng</span>
                  <button
                    type="submit"
                    className="w-8 h-8 rounded-lg bg-[#00A859] hover:bg-[#008f4c] text-white flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors"
                    aria-label="Claim store link"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* =================================================================== */}
      {/* 11. CLEAN MULTI-COLUMN FOOTER */}
      {/* =================================================================== */}
      <footer className="bg-white border-t border-neutral-200/80 py-12 text-xs text-neutral-500">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 space-y-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="col-span-2 md:col-span-1 space-y-3">
              <OndarLogo />
              <p className="text-xs text-neutral-500 leading-relaxed max-w-[260px]">
                Ondar is the tool for sellers who do everything alone: a store link, every order, every customer, and who still owes you, in one place.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <a
                  href="https://x.com/ondarng"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Follow Ondar on X"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-bold text-[11px] transition-colors"
                >
                  <XIcon className="w-3.5 h-3.5" />
                  <span>@ondarng</span>
                </a>
                <a
                  href={WHATSAPP_SUPPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Chat with Ondar on WhatsApp"
                  className="w-8 h-8 rounded-full bg-[#E8F8EF] hover:bg-[#D1F2E0] text-[#25D366] flex items-center justify-center transition-colors"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                </a>
                {CONFIG.INSTAGRAM_URL ? (
                  <a
                    href={CONFIG.INSTAGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow Ondar on Instagram"
                    className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 text-[#E1306C] flex items-center justify-center transition-colors"
                  >
                    <InstagramIcon className="w-4 h-4" />
                  </a>
                ) : (
                  <span
                    aria-label="Instagram placeholder"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-400 text-[10px] font-semibold"
                  >
                    <InstagramIcon className="w-3 h-3" />
                    <span>Instagram</span>
                  </span>
                )}
                {CONFIG.TIKTOK_URL ? (
                  <a
                    href={CONFIG.TIKTOK_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow Ondar on TikTok"
                    className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-900 flex items-center justify-center transition-colors"
                  >
                    <TikTokIcon className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span
                    aria-label="TikTok placeholder"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-400 text-[10px] font-semibold"
                  >
                    <TikTokIcon className="w-3 h-3" />
                    <span>TikTok</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-500">
                Support:{" "}
                <a href={`mailto:${CONFIG.SUPPORT_EMAIL}`} className="font-semibold text-neutral-700 hover:underline">
                  {CONFIG.SUPPORT_EMAIL}
                </a>
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="font-bold text-neutral-900">Product</p>
              <ul className="space-y-2">
                <li>
                  <a href="#features" className="hover:text-neutral-900">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#templates" className="hover:text-neutral-900">
                    Storefront Templates
                  </a>
                </li>
                <li>
                  <a href="#analytics" className="hover:text-neutral-900">
                    Sales Analytics
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-bold text-neutral-900">Resources</p>
              <ul className="space-y-2">
                <li>
                  <a href="#how-it-works" className="hover:text-neutral-900">
                    How it works
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-neutral-900">
                    FAQ
                  </a>
                </li>
                <li>
                  <a
                    href={WHATSAPP_SUPPORT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-neutral-900"
                  >
                    WhatsApp Support
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-bold text-neutral-900">Account</p>
              <ul className="space-y-2">
                <li>
                  <Link href={registerHref} className="hover:text-neutral-900">
                    Create store
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-neutral-900">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/academy" className="hover:text-neutral-900">
                    Ondar Academy
                  </Link>
                </li>
                <li>
                  <Link href="/help" className="hover:text-neutral-900">
                    Help Center
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-neutral-900">
                    Terms &amp; Conditions
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-neutral-900">
                    Privacy Policy
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-neutral-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-neutral-400">
            <span>&copy; 2026 Ondar.</span>
            <span>Built in Enugu by Caleb.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
