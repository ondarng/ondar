"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  MessageCircle,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
  Zap,
} from "lucide-react";
import { OndarLogo } from "@/components/OndarLogo";

const ONDAR_SUPPORT_WHATSAPP = "2347041402806";
const WHATSAPP_SUPPORT_URL = `https://wa.me/${ONDAR_SUPPORT_WHATSAPP}?text=${encodeURIComponent(
  "Hello Ondar team, I sell on social media and I want to set up my shop."
)}`;

type TemplateFilter = "all" | "fashion" | "luxe" | "electronics" | "food" | "universal";

export default function LandingPage() {
  const router = useRouter();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeTemplateFilter, setActiveTemplateFilter] = useState<TemplateFilter>("all");
  const [copiedHeroAcc, setCopiedHeroAcc] = useState(false);
  const [copiedBankCard, setCopiedBankCard] = useState(false);
  const [claimSlug, setClaimSlug] = useState("");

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
    router.push(cleaned ? `/register?slug=${encodeURIComponent(cleaned)}` : "/register");
  };

  const faqs = [
    {
      q: "Is my money safe? Does Ondar hold my funds?",
      a: "Yes, 100% safe. Customers pay directly into your own bank account (OPay, GTBank, Kuda, Zenith, etc.). Ondar never holds your sales money or delays your payout.",
    },
    {
      q: "How does the 2-hour stock hold work?",
      a: "The moment a customer places an order, Ondar atomically reserves that item for 2 hours so nobody else can buy the last piece. Once they tap 'I have sent payment', it locks for up to 48 hours while you confirm your bank alert. Unpaid expired holds release automatically every 15 minutes.",
    },
    {
      q: "What if my customers still want to negotiate in DMs?",
      a: "You can close deals in WhatsApp or Instagram DMs and generate a private 24-hour Custom Checkout Link with the exact agreed price and seller note — keeping your stock reserved and records accurate.",
    },
    {
      q: "Do I need a website, domain, or coding skills?",
      a: "No. You get a dedicated storefront link (yourbrand.ondar.ng) immediately upon sign-up, with 5 industry templates you can switch anytime.",
    },
    {
      q: "Can I track where my visitors and sales come from?",
      a: "Yes. Ondar's built-in analytics dashboard tracks store visits, conversion rate, net profit after product cost, and traffic attribution across Instagram, WhatsApp, TikTok, X, and Google.",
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
              href="/register"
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
                From &ldquo;Send DM&rdquo;
                <br />
                <span className="text-[#008751]">to &ldquo;Order Received.&rdquo;</span>
              </h1>

              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed max-w-lg">
                Turn your Instagram, WhatsApp, and TikTok chats into a proper online shop. Share one link, lock stock automatically, and get paid directly — without the back-and-forth.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="px-6 py-3.5 rounded-xl bg-[#008751] hover:bg-[#006B3A] text-white font-bold text-sm inline-flex items-center gap-2 transition-all shadow-sm active:scale-[0.98]"
                >
                  <span>Create your store</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#templates"
                  className="px-5 py-3.5 rounded-xl bg-white hover:bg-neutral-50 border border-neutral-200 text-neutral-800 font-bold text-sm inline-flex items-center gap-2 transition-all"
                >
                  <span>See storefront styles</span>
                </a>
              </div>

              <p className="text-xs text-neutral-500 font-medium">
                Free to set up. Takes under 1 minute.
              </p>

              <div className="pt-4 border-t border-neutral-200/80 space-y-1.5 max-w-md">
                <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                  Works seamlessly with your channels
                </p>
                <p className="text-xs font-bold text-neutral-700 flex items-center gap-3 flex-wrap">
                  <span>WhatsApp</span>
                  <span className="text-neutral-300">&bull;</span>
                  <span>Instagram</span>
                  <span className="text-neutral-300">&bull;</span>
                  <span>TikTok</span>
                  <span className="text-neutral-300">&bull;</span>
                  <span>X (Twitter)</span>
                </p>
              </div>
            </div>

            {/* Right Column — Layered Storefront & Checkout Mockup */}
            <div className="lg:col-span-6 relative">
              <div className="bg-[#EBF2EC] rounded-[32px] p-6 sm:p-8 border border-[#D4E6D8] relative overflow-visible">
                <div className="flex justify-end">
                  {/* Phone Storefront Card */}
                  <div className="w-full max-w-[290px] bg-white rounded-[26px] border border-neutral-200/90 shadow-xl p-4 space-y-3.5">
                    <div className="flex items-center justify-between border-b border-neutral-100 pb-2.5">
                      <div>
                        <p className="text-xs font-serif font-black tracking-tight text-neutral-950">
                          AMARA STUDIO
                        </p>
                        <p className="text-[10px] text-neutral-400">Lagos &bull; amarastudio.ondar.ng</p>
                      </div>
                      <span className="w-7 h-7 rounded-full bg-[#E8F8EF] text-[#00A859] flex items-center justify-center relative">
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#00A859] text-white text-[8px] font-bold flex items-center justify-center">
                          2
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-[#171717] text-white text-[10px] font-bold">
                        All
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#F4F4F4] text-neutral-700 text-[10px] font-semibold">
                        Tops
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#F4F4F4] text-neutral-700 text-[10px] font-semibold">
                        Bags
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-neutral-100 bg-white p-1.5 space-y-1.5">
                        <div className="aspect-[3/4] rounded-lg bg-[#E5E7EB] overflow-hidden relative">
                          <img
                            src="/demo/shirt.jpg"
                            alt="Oversized Cotton Tee"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-white/95 text-[8px] font-bold text-neutral-900">
                            Only 2 left
                          </span>
                        </div>
                        <p className="text-[11px] font-bold text-neutral-900 truncate">
                          Oversized Tee
                        </p>
                        <p className="text-[11px] font-black text-neutral-950">₦18,500</p>
                      </div>
                      <div className="rounded-xl border border-neutral-100 bg-white p-1.5 space-y-1.5">
                        <div className="aspect-[3/4] rounded-lg bg-[#E5E7EB] overflow-hidden relative">
                          <img
                            src="/demo/tote.jpg"
                            alt="Structured Leather Tote"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <p className="text-[11px] font-bold text-neutral-900 truncate">
                          Leather Tote
                        </p>
                        <p className="text-[11px] font-black text-neutral-950">₦80,500</p>
                      </div>
                    </div>

                    <div className="w-full py-2.5 rounded-xl bg-[#00A859] text-white text-[11px] font-bold text-center">
                      Buy Now &bull; ₦99,000
                    </div>
                  </div>
                </div>

                {/* Overlapping Floating Checkout Card (Authentic Step 4 Ready to Pay UI) */}
                <div className="sm:absolute sm:left-5 sm:bottom-12 mt-4 sm:mt-0 w-full sm:w-[262px] bg-white rounded-2xl border border-neutral-200 shadow-2xl p-4 space-y-2.5 z-10">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#92400E] text-[9px] font-bold">
                      Awaiting payment
                    </span>
                    <span className="text-[10px] font-bold text-neutral-400">#OND-1048</span>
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
                    <span>1h 58m left</span>
                  </div>
                  <div className="pt-1 border-t border-neutral-100 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-neutral-400">Direct Bank Transfer</p>
                      <p className="text-xs font-bold text-neutral-900">0123456789 &bull; GTBank</p>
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
                    <span>2h stock lock prevents double-selling</span>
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
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-7 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-1">
              <p className="text-sm font-bold text-white">One link. Every social channel.</p>
              <p className="text-xs text-neutral-400">
                Shareable across Instagram bio, WhatsApp status, TikTok &amp; X.
              </p>
            </div>
            <div className="space-y-1 md:border-l md:border-neutral-800 md:pl-6">
              <p className="text-sm font-bold text-white">Your stock stays in sync.</p>
              <p className="text-xs text-neutral-400">
                Automatically reserved for 2 hours at checkout. No double-selling.
              </p>
            </div>
            <div className="space-y-1 md:border-l md:border-neutral-800 md:pl-6">
              <p className="text-sm font-bold text-white">Your money goes to you.</p>
              <p className="text-xs text-neutral-400">
                Direct bank transfers to your own account. Zero escrow hold.
              </p>
            </div>
          </div>
        </section>

        {/* =================================================================== */}
        {/* 4. HOW IT WORKS (3-Step Cards) */}
        {/* =================================================================== */}
        <section id="how-it-works" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-20 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#008751]">
                How Ondar works
              </p>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-neutral-950">
                Your next order starts here.
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-neutral-500 max-w-sm leading-relaxed">
              Set up your shop once, drop the link everywhere, and let Ondar handle inventory, holds, and receipts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Step 1 */}
            <div className="rounded-3xl bg-white border border-neutral-200/90 p-6 flex flex-col justify-between space-y-6 shadow-2xs">
              <div className="space-y-2.5">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-[10px] font-bold uppercase tracking-wider">
                  Step 01
                </span>
                <h3 className="text-lg font-black text-neutral-950">Make it yours.</h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Add your products, prices, and logo — or import hundreds at once with Bulk CSV. Pick a template that fits your brand.
                </p>
              </div>
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-neutral-800">
                <span>yourbrand.ondar.ng</span>
                <Check className="w-4 h-4 text-[#00A859]" />
              </div>
            </div>

            {/* Step 2 */}
            <div className="rounded-3xl bg-white border border-neutral-200/90 p-6 flex flex-col justify-between space-y-6 shadow-2xs">
              <div className="space-y-2.5">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-[10px] font-bold uppercase tracking-wider">
                  Step 02
                </span>
                <h3 className="text-lg font-black text-neutral-950">Share your shop link.</h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Drop your link in your IG bio, WhatsApp status, or TikTok. No more sending 15 photos and prices one by one.
                </p>
              </div>
              <div className="rounded-xl border border-[#A7F3D0] bg-[#E8F8EF] px-3.5 py-2.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-[#065F46]">New order from Instagram</p>
                  <p className="text-[11px] text-[#047857]">2 items · Direct transfer</p>
                </div>
                <span className="font-black text-[#065F46]">₦48,000</span>
              </div>
            </div>

            {/* Step 3 */}
            <div className="rounded-3xl bg-white border border-neutral-200/90 p-6 flex flex-col justify-between space-y-6 shadow-2xs">
              <div className="space-y-2.5">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-[10px] font-bold uppercase tracking-wider">
                  Step 03
                </span>
                <h3 className="text-lg font-black text-neutral-950">Take orders. Stay in control.</h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Buyers check out in 60 seconds, lock stock for 2 hours, and transfer straight to your bank while you track every sale.
                </p>
              </div>
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold text-[10px]">
                  2h stock hold active
                </span>
                <span className="font-bold text-neutral-700">Alert confirmed ✓</span>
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
                    Atomic stock reservation
                  </span>
                  <h3 className="text-2xl font-black tracking-tight text-neutral-950">
                    Never sell the same item twice.
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                    The moment a customer places an order, Ondar locks that item for <strong>2 hours</strong> (and up to 48h once payment is claimed). Expired unpaid orders auto-release every 15 minutes.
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
                  <span>Eliminates &ldquo;sorry, someone just paid for it&rdquo; DMs</span>
                </p>
              </div>

              {/* Right Card — Direct to Bank */}
              <div className="bg-[#05472A] text-white rounded-3xl p-7 sm:p-8 flex flex-col justify-between space-y-6 shadow-md">
                <div className="space-y-3">
                  <span className="inline-block px-2.5 py-1 rounded-full bg-white/10 text-emerald-200 text-[10px] font-extrabold uppercase tracking-wider">
                    Zero custody settlement
                  </span>
                  <h3 className="text-2xl font-black tracking-tight text-white">
                    Straight to your bank. Never held by Ondar.
                  </h3>
                  <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
                    Customers see your verified bank account at checkout with 1-tap copy and transfer directly to you. Instant liquidity with zero escrow delays.
                  </p>
                </div>

                <div className="rounded-2xl bg-white text-neutral-900 p-4 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-neutral-400 font-semibold">Exact order total</p>
                      <p className="text-2xl font-black text-neutral-950">₦32,000</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#E8F8EF] text-[#008751] text-[10px] font-extrabold uppercase">
                      Direct to merchant
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-neutral-100 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-neutral-900">0123456789 · GTBank</p>
                      <p className="text-[11px] text-neutral-500">Amara Studio Enterprises</p>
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
        {/* 6. STOREFRONT TEMPLATES SHOWCASE */}
        {/* =================================================================== */}
        <section id="templates" className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-20 space-y-8">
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

          {/* 3-Column Preview Cards (Modeled on live Storefront Templates) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {filteredTemplates.map((tpl) => (
              <div key={tpl.id} className="space-y-3">
                <div
                  className={`rounded-2xl border p-4 h-[250px] flex flex-col justify-between transition-all overflow-hidden ${
                    tpl.theme === "dark"
                      ? "bg-[#0F172A] border-slate-800 text-white"
                      : tpl.theme === "warm"
                      ? "bg-[#FFF8F4] border-orange-200/80 text-neutral-900"
                      : tpl.theme === "luxe"
                      ? "bg-[#FAF9F5] border-stone-200 text-[#141414]"
                      : "bg-white border-neutral-200 text-neutral-900"
                  }`}
                >
                  {/* Mini Storefront Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {tpl.theme === "dark" && (
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#00A859] to-[#38BDF8] flex items-center justify-center text-white">
                          <Zap className="w-3.5 h-3.5 fill-white stroke-none" />
                        </div>
                      )}
                      <div>
                        <p
                          className={`text-xs font-black tracking-tight ${
                            tpl.theme === "fashion" || tpl.theme === "luxe" ? "font-serif" : ""
                          }`}
                        >
                          {tpl.storeName}
                        </p>
                        <p
                          className={`text-[10px] ${
                            tpl.theme === "dark" ? "text-slate-400" : "text-neutral-500"
                          }`}
                        >
                          {tpl.slug}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        tpl.theme === "dark"
                          ? "bg-slate-800 text-sky-400"
                          : tpl.theme === "warm"
                          ? "bg-orange-100 text-[#BA3C1D]"
                          : "bg-neutral-100 text-neutral-700"
                      }`}
                    >
                      {tpl.badge}
                    </span>
                  </div>

                  {/* Mini Product Preview */}
                  {tpl.image ? (
                    <div className="flex items-center gap-3 rounded-xl p-2 bg-neutral-50 border border-neutral-200/70">
                      <img
                        src={tpl.image}
                        alt={tpl.itemTitle}
                        className="w-16 h-20 rounded-lg object-cover flex-shrink-0 border border-neutral-200/60"
                      />
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-xs font-bold truncate ${
                            tpl.theme === "fashion" || tpl.theme === "luxe" ? "font-serif" : ""
                          }`}
                        >
                          {tpl.itemTitle}
                        </p>
                        <p className="text-sm font-black mt-0.5">{tpl.itemPrice}</p>
                        <span className={`inline-block mt-2 px-2.5 py-1 rounded-md text-[10px] font-bold ${tpl.accent}`}>
                          {tpl.cta}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`rounded-xl p-3 flex items-center justify-between gap-3 ${
                        tpl.theme === "dark"
                          ? "bg-slate-900 border border-slate-800"
                          : "bg-white border border-orange-200/70"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold">{tpl.itemTitle}</p>
                        <p className="text-sm font-black mt-0.5">{tpl.itemPrice}</p>
                      </div>
                      <span className={`px-3 py-1.5 rounded-lg text-[10px] font-bold ${tpl.accent}`}>
                        {tpl.cta}
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-black text-neutral-950">{tpl.label}</h3>
                  <p className="text-xs text-neutral-500">{tpl.subtitle}</p>
                </div>
              </div>
            ))}
          </div>

          <div>
            <Link
              href="/register"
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

            {/* Right Dashboard Mockup */}
            <div className="lg:col-span-7">
              <div className="bg-white text-neutral-900 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                  <div className="flex items-center gap-3">
                    <OndarLogo className="h-5" />
                    <div className="border-l border-neutral-200 pl-3">
                      <p className="text-xs font-black text-neutral-950">Sales &amp; Analytics</p>
                      <p className="text-[11px] text-neutral-400">Conversion: 3.8% &bull; Unified ledger</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-600 text-[10px] font-bold">
                    Last 30 days
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-neutral-200/80 p-3">
                    <p className="text-[10px] text-neutral-500 font-semibold">Revenue</p>
                    <p className="text-base sm:text-xl font-black text-neutral-950 mt-0.5">₦684,500</p>
                  </div>
                  <div className="rounded-2xl border border-[#A7F3D0] bg-[#F4FBF7] p-3">
                    <p className="text-[10px] text-[#065F46] font-semibold">Net profit</p>
                    <p className="text-base sm:text-xl font-black text-[#008751] mt-0.5">₦183,200</p>
                  </div>
                  <div className="rounded-2xl border border-neutral-200/80 p-3">
                    <p className="text-[10px] text-neutral-500 font-semibold">Store visits</p>
                    <p className="text-base sm:text-xl font-black text-neutral-950 mt-0.5">4,810</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Revenue Bars */}
                  <div className="rounded-2xl border border-neutral-200/80 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-neutral-800">Weekly Revenue</span>
                      <span className="text-[10px] font-bold text-[#008751]">+24%</span>
                    </div>
                    <div className="h-24 flex items-end justify-between gap-2 pt-2">
                      {[38, 52, 46, 70, 62, 85, 100].map((h, i) => (
                        <div
                          key={i}
                          className="flex-1 rounded-t-md bg-[#00A859]"
                          style={{ height: `${h}%`, opacity: i === 6 ? 1 : 0.4 + i * 0.08 }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Channel Attribution */}
                  <div className="rounded-2xl border border-neutral-200/80 p-4 space-y-2.5">
                    <span className="text-xs font-bold text-neutral-800 block">Traffic Sources</span>
                    {[
                      { name: "Instagram", pct: "48%", w: "48%" },
                      { name: "WhatsApp", pct: "29%", w: "29%" },
                      { name: "TikTok", pct: "16%", w: "16%" },
                      { name: "Direct / X", pct: "7%", w: "7%" },
                    ].map((ch) => (
                      <div key={ch.name} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-600">
                          <span>{ch.name}</span>
                          <span className="font-bold text-neutral-900">{ch.pct}</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-neutral-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#00A859]"
                            style={{ width: ch.w }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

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
                desc: "Record offline walk-in or manual DM sales in the same unified ledger so your stock counts stay 100% accurate.",
              },
              {
                icon: FileSpreadsheet,
                title: "Sync your entire catalogue",
                desc: "Upload hundreds of products via Bulk CSV with live validation preview, full variants, and privacy-toggled inventory value.",
              },
              {
                icon: Receipt,
                title: "Branded receipts & live alerts",
                desc: "Customers get live order tracking links and receipts with your logo; you get instant audio chimes when orders land.",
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
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#171717] hover:bg-neutral-800 text-white text-xs font-bold transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Chat with us on WhatsApp</span>
              </a>
            </div>

            <div className="lg:col-span-8 divide-y divide-neutral-200 border-t border-b border-neutral-200">
              {faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq.q} className="py-4">
                    <button
                      type="button"
                      onClick={() => toggleFaq(idx)}
                      className="w-full flex items-center justify-between text-left gap-4 cursor-pointer"
                    >
                      <span className="text-sm font-bold text-neutral-950">{faq.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-neutral-500 flex-shrink-0 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed mt-2.5 pr-6">
                        {faq.a}
                      </p>
                    )}
                  </div>
                );
              })}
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
                Ready in 60 seconds
              </p>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                Your next &ldquo;Order received&rdquo; starts with one link.
              </h2>
              <p className="text-xs sm:text-sm text-emerald-50/90 max-w-lg">
                Turn messy Instagram and WhatsApp chats into calm, trackable sales with 2-hour stock holds and direct bank payouts.
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-4">
                <Link
                  href="/register"
                  className="px-6 py-3.5 rounded-xl bg-[#FFBF00] hover:bg-[#F2B500] text-neutral-950 font-black text-sm inline-flex items-center gap-2 shadow-md transition-all active:scale-[0.98]"
                >
                  <span>Create your free store</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <span className="text-xs text-emerald-100 font-medium">
                  Free to start. No card required.
                </span>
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
            <div className="col-span-2 md:col-span-1 space-y-2.5">
              <OndarLogo />
              <p className="text-xs text-neutral-500 leading-relaxed max-w-[220px]">
                Commerce operating system built for African social merchants.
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
                  <Link href="/register" className="hover:text-neutral-900">
                    Create store
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-neutral-900">
                    Sign in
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
            <span>&copy; {new Date().getFullYear()} Ondar Technologies Ltd. All rights reserved.</span>
            <span>Built for Nigerian &amp; African social commerce.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
