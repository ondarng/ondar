"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { parseWhatsappProductList } from "@/lib/whatsappImport";
import { compressImageFileToDataUrl } from "@/lib/imageCompress";
import { formatToWhatsappNumber, getWhatsappChatUrl } from "@/lib/phone";
import {
  ShieldCheck,
  Store,
  ExternalLink,
  Package,
  ShoppingBag,
  TrendingUp,
  Search,
  Users,
  CheckCircle2,
  Clock,
  LogOut,
  Copy,
  Check,
  RotateCw,
  MessageCircle,
  Building2,
  Key,
  Lock,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Image as ImageIcon,
  Plus,
  X,
  Sparkles,
  Trash2,
  Mail,
} from "lucide-react";
import { OndarLogo } from "@/components/OndarLogo";
import { AdminTrafficSection } from "@/components/admin/AdminTrafficSection";

interface MerchantSummary {
  totalMerchants: number;
  completedOnboarding: number;
  inProgressOnboarding: number;
  merchantsWithProducts: number;
  merchantsWithOrders: number;
  storeVisits: number;
  totalProducts: number;
  totalOrders: number;
  totalRevenueNaira: number;
}

interface MerchantItem {
  id: string;
  email: string;
  createdAt: string;
  onboardingStep: number;
  onboardingState: string;
  plan: string;
  trialEndsAt: string | null;
  paidUntil: string | null;
  lastActiveAt?: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  signupReferrer: string | null;
  business: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    whatsappNumber: string;
    phoneNumber: string | null;
    state: string;
    city: string;
    address: string | null;
    deliveryEnabled: boolean;
    pickupEnabled: boolean;
    templateId: string;
    storeUrl: string;
    relativeStoreUrl: string;
    whatsappLink: string | null;
  } | null;
  payout: {
    bankName: string;
    bankCode: string;
    accountNumber: string;
    accountName: string;
    isVerified: boolean;
  } | null;
  stats: {
    productCount: number;
    orderCount: number;
    debtCount?: number;
    storeVisits: number;
    revenueNaira: number;
  };
  recentProducts: Array<{
    id: string;
    name: string;
    priceNaira: number;
    stockOnHand: number;
    status: string;
  }>;
  recentOrders: Array<{
    id: string;
    orderNumber: number;
    totalNaira: number;
    orderStatus: string;
    paymentStatus: string;
    paymentRoute: string | null;
    createdAt: string;
  }>;
}

export function AdminDashboardClient({ initialAuthenticated }: { initialAuthenticated: boolean }) {
  const [isAuthenticated, setIsAuthenticated] = useState(initialAuthenticated);
  const [password, setPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [summary, setSummary] = useState<MerchantSummary | null>(null);
  const [merchants, setMerchants] = useState<MerchantItem[]>([]);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [expandedMerchantId, setExpandedMerchantId] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [merchantToDelete, setMerchantToDelete] = useState<MerchantItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [billingDrafts, setBillingDrafts] = useState<
    Record<string, { plan: string; paidUntil: string }>
  >({});
  const [savingBillingId, setSavingBillingId] = useState<string | null>(null);
  const [generatingClaimId, setGeneratingClaimId] = useState<string | null>(null);
  const [claimUrls, setClaimUrls] = useState<Record<string, string>>({});

  // Create Store Modal State
  const [isCreateStoreOpen, setIsCreateStoreOpen] = useState(false);
  const [csBusinessName, setCsBusinessName] = useState("");
  const [csSlug, setCsSlug] = useState("");
  const [csSlugTouched, setCsSlugTouched] = useState(false);
  const [csWhatsapp, setCsWhatsapp] = useState("");
  const [csCity, setCsCity] = useState("Lagos");
  const [csState, setCsState] = useState("Lagos");
  const [csBrandColor, setCsBrandColor] = useState("#14110F");
  const [csProductsText, setCsProductsText] = useState("");
  const [csProducts, setCsProducts] = useState<
    Array<{ name: string; priceNaira: string; stockOnHand: string; imageUrl: string | null }>
  >([]);
  const [csSubmitting, setCsSubmitting] = useState(false);
  const [csError, setCsError] = useState<string | null>(null);
  const [csResult, setCsResult] = useState<{
    businessName: string;
    slug: string;
    productCount: number;
    claimUrl: string;
    storeUrl: string;
    whatsappShareUrl: string | null;
  } | null>(null);

  const csParsedProducts = useMemo(() => parseWhatsappProductList(csProductsText), [csProductsText]);

  const handleParseTextIntoRows = () => {
    const parsed = parseWhatsappProductList(csProductsText);
    if (parsed.length === 0) return;
    setCsProducts((prev) => [
      ...prev,
      ...parsed.map((p) => ({
        name: p.name,
        priceNaira: String(p.priceNaira),
        stockOnHand: String(p.stockOnHand),
        imageUrl: null,
      })),
    ]);
    setCsProductsText("");
  };

  const handleAddEmptyProductRow = () => {
    setCsProducts((prev) => [...prev, { name: "", priceNaira: "", stockOnHand: "10", imageUrl: null }]);
  };

  const handleProductPhotoUpload = async (idx: number, file: File) => {
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxWidth: 1000,
        maxHeight: 1000,
        quality: 0.82,
      });
      setCsProducts((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, imageUrl: compressed } : item))
      );
    } catch (err: any) {
      setCsError(err?.message || "Could not process product photo.");
    }
  };

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (csSubmitting) return;
    setCsSubmitting(true);
    setCsError(null);
    try {
      const structuredProducts = csProducts
        .filter((p) => p.name.trim() && Number(p.priceNaira) > 0)
        .map((p) => ({
          name: p.name.trim(),
          priceNaira: Math.round(Number(p.priceNaira)),
          stockOnHand: Math.max(0, Math.round(Number(p.stockOnHand) || 10)),
          imageUrl: p.imageUrl,
        }));

      const res = await fetch("/api/admin/merchants/create-store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: csBusinessName.trim(),
          slug: csSlug.trim() || csBusinessName.trim(),
          whatsappNumber: csWhatsapp.trim(),
          city: csCity.trim() || "Lagos",
          state: csState.trim() || "Lagos",
          brandColor: csBrandColor,
          products: structuredProducts.length > 0 ? structuredProducts : undefined,
          productsText: structuredProducts.length === 0 ? csProductsText : "",
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCsResult(data);
        fetchMerchants();
      } else {
        setCsError(data.error || "Could not create store.");
      }
    } catch {
      setCsError("Network error creating store.");
    } finally {
      setCsSubmitting(false);
    }
  };

  const resetCreateStoreModal = () => {
    setIsCreateStoreOpen(false);
    setCsBusinessName("");
    setCsSlug("");
    setCsSlugTouched(false);
    setCsWhatsapp("");
    setCsCity("Lagos");
    setCsState("Lagos");
    setCsBrandColor("#14110F");
    setCsProductsText("");
    setCsProducts([]);
    setCsError(null);
    setCsResult(null);
  };

  const handleGenerateClaimLink = async (m: MerchantItem) => {
    setGeneratingClaimId(m.id);
    try {
      const res = await fetch(`/api/admin/merchants/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "GENERATE_CLAIM_LINK" }),
      });
      const data = await res.json();
      if (res.ok && data.claimUrl) {
        setClaimUrls((prev) => ({ ...prev, [m.id]: data.claimUrl }));
        try {
          await navigator.clipboard.writeText(data.claimUrl);
          setCopiedText(`claim-${m.id}`);
          setTimeout(() => setCopiedText(null), 2500);
        } catch {}
      } else {
        setFetchError(data.error || "Failed to generate claim link");
      }
    } catch {
      setFetchError("Network error generating claim link");
    } finally {
      setGeneratingClaimId(null);
    }
  };

  const handleSaveBilling = async (m: MerchantItem) => {
    const draft = billingDrafts[m.id] || {
      plan: m.plan || "TRIAL",
      paidUntil: m.paidUntil ? m.paidUntil.slice(0, 10) : "",
    };
    setSavingBillingId(m.id);
    try {
      const res = await fetch(`/api/admin/merchants/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: draft.plan,
          paidUntil: draft.paidUntil ? new Date(`${draft.paidUntil}T23:59:59Z`).toISOString() : null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.merchant) {
        setMerchants((prev) =>
          prev.map((item) =>
            item.id === m.id
              ? {
                  ...item,
                  plan: data.merchant.plan,
                  trialEndsAt: data.merchant.trialEndsAt,
                  paidUntil: data.merchant.paidUntil,
                }
              : item
          )
        );
      } else {
        setFetchError(data.error || "Failed to update billing");
      }
    } catch {
      setFetchError("Network error updating merchant billing");
    } finally {
      setSavingBillingId(null);
    }
  };

  const handleMarkPaid30Days = async (m: MerchantItem) => {
    setSavingBillingId(m.id);
    try {
      const res = await fetch(`/api/admin/merchants/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "MARK_PAID_30_DAYS" }),
      });
      const data = await res.json();
      if (res.ok && data.merchant) {
        setMerchants((prev) =>
          prev.map((item) =>
            item.id === m.id
              ? {
                  ...item,
                  plan: data.merchant.plan,
                  trialEndsAt: data.merchant.trialEndsAt,
                  paidUntil: data.merchant.paidUntil,
                }
              : item
          )
        );
        setBillingDrafts((prev) => ({
          ...prev,
          [m.id]: {
            plan: data.merchant.plan,
            paidUntil: data.merchant.paidUntil ? data.merchant.paidUntil.slice(0, 10) : "",
          },
        }));
      } else {
        setFetchError(data.error || "Failed to mark paid +30 days");
      }
    } catch {
      setFetchError("Network error updating merchant billing");
    } finally {
      setSavingBillingId(null);
    }
  };

  const handleDeleteMerchant = async () => {
    if (!merchantToDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/admin/merchants/${merchantToDelete.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setMerchants((prev) => prev.filter((m) => m.id !== merchantToDelete.id));
        setMerchantToDelete(null);
        fetchMerchants();
      }
    } catch (err) {
      console.error("Failed to delete merchant:", err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const fetchMerchants = async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await fetch("/api/admin/merchants", {
        cache: "no-store",
      });
      if (res.status === 401) {
        setIsAuthenticated(false);
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSummary(data.summary);
        setMerchants(data.merchants || []);
      } else {
        setFetchError(data.error || `Failed to load admin metrics (HTTP ${res.status})`);
      }
    } catch (err) {
      console.error("Failed to load merchants:", err);
      setFetchError("Network error while loading merchants.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchMerchants();
    }
  }, [isAuthenticated]);

  const filteredMerchants = useMemo(() => {
    let list = merchants;
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((m) => {
        return (
          m.email.toLowerCase().includes(q) ||
          Boolean(m.business?.name?.toLowerCase().includes(q)) ||
          Boolean(m.business?.slug?.toLowerCase().includes(q)) ||
          Boolean(m.business?.whatsappNumber?.includes(q)) ||
          Boolean(m.business?.phoneNumber?.includes(q)) ||
          Boolean(m.payout?.accountNumber?.includes(q)) ||
          Boolean(m.payout?.accountName?.toLowerCase().includes(q))
        );
      });
    }
    if (activeFilter === "completed") {
      list = list.filter((m) => m.onboardingState === "COMPLETED");
    } else if (activeFilter === "in_progress") {
      list = list.filter((m) => m.onboardingState !== "COMPLETED");
    } else if (activeFilter === "has_products") {
      list = list.filter((m) => m.stats.productCount > 0);
    } else if (activeFilter === "has_orders") {
      list = list.filter((m) => m.stats.orderCount > 0);
    }
    return list;
  }, [merchants, search, activeFilter]);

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
      } else {
        setLoginError(data.error || "Invalid admin passcode.");
      }
    } catch {
      setLoginError("Network error. Please try again.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const [isMigratingImages, setIsMigratingImages] = useState(false);
  const [migrateStatus, setMigrateStatus] = useState<string | null>(null);

  const handleMigrateCloudinary = async () => {
    if (isMigratingImages) return;
    setIsMigratingImages(true);
    setMigrateStatus("Checking...");
    let totalMigrated = 0;
    try {
      while (true) {
        const res = await fetch("/api/admin/migrate-cloudinary", { method: "POST" });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setMigrateStatus(data.error || "Migration failed");
          break;
        }
        totalMigrated += data.migrated || 0;
        const left = data.remaining?.total ?? 0;
        if (left === 0 || ((data.migrated || 0) === 0 && (data.failed || 0) > 0)) {
          setMigrateStatus(
            left === 0
              ? `Done (${totalMigrated} moved)`
              : data.lastError
              ? `Error: ${String(data.lastError).slice(0, 80)}`
              : `Moved ${totalMigrated}, ${left} left`
          );
          break;
        }
        setMigrateStatus(`Moved ${totalMigrated} (${left} left)...`);
      }
    } catch {
      setMigrateStatus("Network error");
    } finally {
      setIsMigratingImages(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/auth", { method: "DELETE" });
      setIsAuthenticated(false);
      setMerchants([]);
      setSummary(null);
    } catch {
      // Ignore
    }
  };

  // --------------------------------------------------------------------------
  // LOGIN SCREEN
  // --------------------------------------------------------------------------
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-neutral-950 flex flex-col justify-center items-center px-4 py-12 text-white selection:bg-[#00A859] selection:text-white">
        <div className="w-full max-w-md bg-neutral-900/90 border border-neutral-800 rounded-3xl p-8 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[#00A859]">
                <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
                  Ondar Admin
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    Internal
                  </span>
                </h1>
                <p className="text-xs text-neutral-400">Merchant Directory & Stores</p>
              </div>
            </div>
            <Link href="/" className="text-xs text-neutral-500 hover:text-neutral-300 transition-colors">
              Back to site ↗
            </Link>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-2">
                Admin Security Passcode
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter passcode"
                  autoFocus
                  required
                  className="w-full h-12 bg-neutral-800/80 border border-neutral-700/80 rounded-2xl pl-10 pr-4 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#00A859] focus:ring-1 focus:ring-[#00A859] transition-all"
                />
              </div>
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
              className="w-full h-12 bg-[#00A859] hover:bg-[#00924c] disabled:opacity-50 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-950/40 cursor-pointer"
            >
              {isLoggingIn ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <span>Access Admin Portal</span>
              )}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-neutral-800/80 text-center">
            <p className="text-[11px] text-neutral-500">
              Restricted to Ondar administrators.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // AUTHENTICATED DASHBOARD
  // --------------------------------------------------------------------------
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 selection:bg-[#00A859] selection:text-white pb-20">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-neutral-900/80 backdrop-blur-md border-b border-neutral-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2">
              <span className="text-xl font-black tracking-tight text-white">ondar</span>
            </Link>
            <div className="h-4 w-px bg-neutral-700" />
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-neutral-200">Admin Directory</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Live Overview
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsCreateStoreOpen(true)}
              className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-[#00A859] hover:bg-[#008f4c] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Store</span>
            </button>

            <Link
              href="/admin/email"
              title="Open Email Studio"
              className="px-3 py-2 rounded-xl text-xs font-bold text-emerald-300 bg-[#00A859]/15 hover:bg-[#00A859]/25 border border-[#00A859]/30 transition-colors flex items-center gap-1.5"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email</span>
            </Link>

            <button
              type="button"
              onClick={handleMigrateCloudinary}
              disabled={isMigratingImages}
              title="Move remaining base64 images from Supabase to Cloudinary"
              className="px-3 py-2 rounded-xl text-xs font-bold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <span>{migrateStatus || "Migrate Images"}</span>
            </button>

            <button
              onClick={fetchMerchants}
              disabled={isLoading}
              title="Refresh merchant list"
              className="p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800 border border-neutral-800 transition-colors flex items-center gap-1.5 text-xs font-semibold"
            >
              <RotateCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-[#00A859]" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              onClick={handleLogout}
              className="px-3 py-2 rounded-xl text-xs font-bold text-neutral-400 hover:text-white hover:bg-neutral-800 border border-neutral-800 transition-colors flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {fetchError && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{fetchError}</span>
            </div>
            <button
              type="button"
              onClick={fetchMerchants}
              className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-bold cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}
        {/* KPI Summary Cards */}
        {summary && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <div className="bg-neutral-900/90 border border-neutral-800/90 rounded-2xl p-4.5">
              <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold mb-2">
                <span>Total Merchants</span>
                <Users className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-black text-white">{summary.totalMerchants}</div>
              <div className="text-[11px] text-neutral-400 mt-1 flex items-center gap-1">
                <span className="text-emerald-400 font-semibold">{summary.completedOnboarding} live</span>
                <span>·</span>
                <span>{summary.inProgressOnboarding} onboarding</span>
              </div>
            </div>

            <div className="bg-neutral-900/90 border border-neutral-800/90 rounded-2xl p-4.5">
              <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold mb-2">
                <span>Store Visits</span>
                <Store className="w-4 h-4 text-blue-400" />
              </div>
              <div className="text-2xl font-black text-white">{summary.storeVisits}</div>
              <div className="text-[11px] text-neutral-400 mt-1">
                Across all storefronts
              </div>
            </div>

            <div className="bg-neutral-900/90 border border-neutral-800/90 rounded-2xl p-4.5">
              <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold mb-2">
                <span>Products Listed</span>
                <Package className="w-4 h-4 text-purple-400" />
              </div>
              <div className="text-2xl font-black text-white">{summary.totalProducts}</div>
              <div className="text-[11px] text-neutral-400 mt-1">
                <span className="text-purple-300 font-semibold">{summary.merchantsWithProducts}</span> merchants with products
              </div>
            </div>

            <div className="bg-neutral-900/90 border border-neutral-800/90 rounded-2xl p-4.5">
              <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold mb-2">
                <span>Total Orders</span>
                <ShoppingBag className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-black text-white">{summary.totalOrders}</div>
              <div className="text-[11px] text-neutral-400 mt-1">
                <span className="text-amber-300 font-semibold">{summary.merchantsWithOrders}</span> merchants with orders
              </div>
            </div>

            <div className="bg-neutral-900/90 border border-neutral-800/90 rounded-2xl p-4.5 col-span-2 lg:col-span-2">
              <div className="flex items-center justify-between text-neutral-400 text-xs font-semibold mb-2">
                <span>Platform GMV</span>
                <TrendingUp className="w-4 h-4 text-[#00A859]" />
              </div>
              <div className="text-2xl font-black text-white">
                ₦{summary.totalRevenueNaira.toLocaleString()}
              </div>
              <div className="text-[11px] text-neutral-400 mt-1">
                Gross sales volume
              </div>
            </div>
          </div>
        )}

        {/* Platform Visitor Acquisition & Traffic Sources */}
        <AdminTrafficSection />


        {/* Search & Filter Toolbar */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search store name, slug, email, phone or bank..."
                className="w-full h-11 bg-neutral-900 border border-neutral-800 rounded-xl pl-10 pr-4 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#00A859] transition-colors"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {[
                { id: "all", label: "All Users" },
                { id: "completed", label: "Active Stores" },
                { id: "in_progress", label: "In Progress" },
                { id: "has_products", label: "With Products" },
                { id: "has_orders", label: "With Orders" },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setActiveFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    activeFilter === f.id
                      ? "bg-[#00A859] text-white shadow-sm"
                      : "bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white hover:bg-neutral-800/80"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="text-xs text-neutral-400 font-medium">
            Showing <strong className="text-white">{merchants.length}</strong> merchant{merchants.length === 1 ? "" : "s"}
          </div>
        </div>

        {/* Merchant Cards List */}
        {isLoading && merchants.length === 0 ? (
          <div className="p-16 text-center text-neutral-500 space-y-3">
            <RotateCw className="w-6 h-6 animate-spin mx-auto text-[#00A859]" />
            <p className="text-xs">Loading merchant directory...</p>
          </div>
        ) : filteredMerchants.length === 0 ? (
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-2xl p-12 text-center space-y-2">
            <p className="text-sm font-bold text-white">No merchants found</p>
            <p className="text-xs text-neutral-500">
              {search ? "Try clearing your search query or filters." : "No merchants have signed up yet."}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredMerchants.map((m) => {
              const isExpanded = expandedMerchantId === m.id;
              const hasLiveStore = Boolean(m.business?.slug);
              const isCompleted = m.onboardingState === "COMPLETED";

              return (
                <div
                  key={m.id}
                  className="bg-neutral-900 border border-neutral-800/90 hover:border-neutral-700/80 rounded-2xl overflow-hidden transition-all shadow-sm"
                >
                  {/* Card Header Row */}
                  <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Left: Store identity & credentials */}
                    <div className="flex items-start gap-3.5 min-w-0">
                      {/* Avatar */}
                      <div className="w-11 h-11 rounded-2xl bg-neutral-800 border border-neutral-700/60 flex items-center justify-center font-bold text-emerald-400 text-sm shrink-0 overflow-hidden">
                        {m.business?.logoUrl ? (
                          <img
                            src={m.business.logoUrl}
                            alt=""
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          (m.business?.name?.slice(0, 2) || m.email.slice(0, 2)).toUpperCase()
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-bold text-white truncate">
                            {m.business?.name || "Unnamed Store (In Setup)"}
                          </h2>

                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                              <CheckCircle2 className="w-3 h-3" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/20">
                              <Clock className="w-3 h-3" />
                              Step {m.onboardingStep} · Onboarding
                            </span>
                          )}

                          {m.business?.state && (
                            <span className="text-[10px] text-neutral-400 bg-neutral-800 px-2 py-0.5 rounded-full">
                              {m.business.city ? `${m.business.city}, ` : ""}{m.business.state}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-400">
                          <span className="text-neutral-300 font-mono text-[11px]">{m.email}</span>
                          <span>·</span>
                          <span className="text-neutral-500">
                            Joined {new Date(m.createdAt).toLocaleDateString("en-NG", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Middle: Store link & WhatsApp action */}
                    <div className="flex flex-wrap items-center gap-2">
                      {hasLiveStore ? (
                        <>
                          <a
                            href={m.business?.relativeStoreUrl || `/s/${m.business?.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-9 px-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Store className="w-3.5 h-3.5" />
                            <span>Visit Storefront</span>
                            <ExternalLink className="w-3 h-3 ml-0.5 opacity-80" />
                          </a>

                          <button
                            type="button"
                            onClick={() => handleCopy(m.business?.storeUrl || "", m.id)}
                            className="h-9 px-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                            title="Copy Store URL"
                          >
                            {copiedText === m.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="text-[11px] text-emerald-400">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-neutral-400" />
                                <span className="text-[11px] font-mono">/{m.business?.slug}</span>
                              </>
                            )}
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-neutral-500 italic bg-neutral-800/60 px-3 py-1.5 rounded-xl">
                          No storefront link yet
                        </span>
                      )}

                      <Link
                        href={`/admin/email?merchantId=${m.id}`}
                        title={`Email ${m.email}`}
                        className="h-9 px-3 rounded-xl bg-neutral-800/90 hover:bg-neutral-700 border border-neutral-700 text-neutral-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Email</span>
                      </Link>

                      {m.business?.whatsappLink && (
                        <a
                          href={m.business.whatsappLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-9 px-3 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/30 text-[#25D366] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}

                      <button
                        type="button"
                        disabled={generatingClaimId === m.id}
                        onClick={() => handleGenerateClaimLink(m)}
                        title="Generate 1-click store claim link for this merchant"
                        className="h-9 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Key className="w-3.5 h-3.5" />
                        <span>
                          {copiedText === `claim-${m.id}`
                            ? "Claim Link Copied ✓"
                            : generatingClaimId === m.id
                            ? "Generating..."
                            : "Claim Link"}
                        </span>
                      </button>

                      {claimUrls[m.id] && m.business?.whatsappNumber && (
                        <a
                          href={getWhatsappChatUrl(
                            formatToWhatsappNumber(m.business.whatsappNumber),
                            `Hi ${m.business.name}! Your Ondar store (${m.business.storeUrl}) is live. Tap here to set your email & password and take over: ${claimUrls[m.id]}`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-9 px-3 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/35 text-[#25D366] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Send Claim</span>
                        </a>
                      )}

                      <button
                        type="button"
                        disabled={savingBillingId === m.id}
                        onClick={() => handleMarkPaid30Days(m)}
                        className="h-9 px-3 rounded-xl bg-[#00A859]/20 hover:bg-[#00A859]/30 border border-[#00A859]/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{savingBillingId === m.id ? "Updating..." : "Mark paid +30 days"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMerchantToDelete(m)}
                        title="Delete merchant account"
                        className="h-9 w-9 rounded-xl bg-neutral-800/80 hover:bg-rose-500/20 text-neutral-400 hover:text-rose-400 border border-neutral-700/60 transition-colors flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Secondary info bar: Bank account & catalog metrics */}
                  <div className="bg-neutral-950/60 px-4 sm:px-5 py-3 border-t border-neutral-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                    {/* Bank Info */}
                    <div className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                      {m.payout ? (
                        <div className="flex items-center gap-2 text-neutral-300">
                          <span className="font-semibold text-white">{m.payout.bankName}</span>
                          <span className="font-mono text-neutral-400">
                            {m.payout.accountNumber}
                          </span>
                          <span className="text-neutral-500">({m.payout.accountName})</span>
                          {m.payout.isVerified && (
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          )}
                        </div>
                      ) : (
                        <span className="text-neutral-500 italic">No settlement bank added</span>
                      )}
                    </div>

                    {/* Stats & Expand Toggle */}
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-3 text-neutral-400 font-medium">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          m.plan === "PAID"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-neutral-800 text-neutral-300 border border-neutral-700"
                        }`}>
                          {m.plan || "TRIAL"}
                        </span>
                        <span>
                          <strong className="text-white">{m.stats.storeVisits}</strong> visits
                        </span>
                        <span>·</span>
                        <span>
                          <strong className="text-white">{m.stats.productCount}</strong> products
                        </span>
                        <span>·</span>
                        <span>
                          <strong className="text-white">{m.stats.orderCount}</strong> orders
                        </span>
                        <span>?</span>
                        <span>
                          <strong className="text-white">{m.stats.debtCount ?? 0}</strong> debts
                        </span>
                        <span>?</span>
                        <span>
                          Paid until:{" "}
                          <strong className="text-white">
                            {m.paidUntil ? m.paidUntil.slice(0, 10) : "?"}
                          </strong>
                        </span>
                        {m.lastActiveAt && (
                          <>
                            <span>?</span>
                            <span>
                              Active:{" "}
                              <strong className="text-white">
                                {m.lastActiveAt.slice(0, 10)}
                              </strong>
                            </span>
                          </>
                        )}
                        {m.stats.revenueNaira > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-400 font-bold">
                              ₦{m.stats.revenueNaira.toLocaleString()}
                            </span>
                          </>
                        )}
                      </div>

                      <button
                        onClick={() =>
                          setExpandedMerchantId(isExpanded ? null : m.id)
                        }
                        className="text-neutral-400 hover:text-white flex items-center gap-1 font-semibold text-xs transition-colors"
                      >
                        <span>{isExpanded ? "Hide Details" : "View Details"}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expandable Section: Billing, Products & Orders details */}
                  {isExpanded && (
                    <div className="bg-neutral-950/90 border-t border-neutral-800 p-4 sm:p-6 space-y-6">
                      {/* Acquisition / UTM Attribution */}
                      {(m.utmSource || m.utmMedium || m.utmCampaign || m.signupReferrer) && (
                        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-3.5 text-xs flex flex-wrap items-center gap-x-4 gap-y-1.5 text-neutral-300">
                          <span className="font-bold text-neutral-400 uppercase tracking-wider text-[10px]">
                            Signup Attribution
                          </span>
                          {m.utmSource && (
                            <span>
                              source: <strong className="text-white">{m.utmSource}</strong>
                            </span>
                          )}
                          {m.utmMedium && (
                            <span>
                              medium: <strong className="text-white">{m.utmMedium}</strong>
                            </span>
                          )}
                          {m.utmCampaign && (
                            <span>
                              campaign: <strong className="text-white">{m.utmCampaign}</strong>
                            </span>
                          )}
                          {m.signupReferrer && (
                            <span className="truncate max-w-xs" title={m.signupReferrer}>
                              referrer: <strong className="text-white">{m.signupReferrer}</strong>
                            </span>
                          )}
                        </div>
                      )}
                      {/* Manual Billing Controls */}
                      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 flex flex-wrap items-end justify-between gap-3">
                        <div className="flex flex-wrap items-end gap-3">
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                              Plan
                            </label>
                            <select
                              value={billingDrafts[m.id]?.plan ?? (m.plan || "TRIAL")}
                              onChange={(e) =>
                                setBillingDrafts((prev) => ({
                                  ...prev,
                                  [m.id]: {
                                    plan: e.target.value,
                                    paidUntil:
                                      prev[m.id]?.paidUntil ??
                                      (m.paidUntil ? m.paidUntil.slice(0, 10) : ""),
                                  },
                                }))
                              }
                              className="h-9 bg-neutral-950 border border-neutral-700 rounded-xl px-3 text-xs font-bold text-white focus:outline-none focus:border-[#00A859]"
                            >
                              <option value="TRIAL">TRIAL</option>
                              <option value="PAID">PAID</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                              Paid Until
                            </label>
                            <input
                              type="date"
                              value={
                                billingDrafts[m.id]?.paidUntil ??
                                (m.paidUntil ? m.paidUntil.slice(0, 10) : "")
                              }
                              onChange={(e) =>
                                setBillingDrafts((prev) => ({
                                  ...prev,
                                  [m.id]: {
                                    plan: prev[m.id]?.plan ?? (m.plan || "TRIAL"),
                                    paidUntil: e.target.value,
                                  },
                                }))
                              }
                              className="h-9 bg-neutral-950 border border-neutral-700 rounded-xl px-3 text-xs text-white focus:outline-none focus:border-[#00A859]"
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={savingBillingId === m.id}
                          onClick={() => handleSaveBilling(m)}
                          className="h-9 px-4 rounded-xl bg-[#00A859] hover:bg-[#00924c] disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          {savingBillingId === m.id ? "Saving..." : "Save Billing"}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Products list */}
                        <div className="space-y-3">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-2">
                            <Package className="w-3.5 h-3.5 text-purple-400" />
                            Recent Products ({m.stats.productCount})
                          </h3>
                          {m.recentProducts.length === 0 ? (
                            <p className="text-xs text-neutral-500 italic">No products added yet.</p>
                          ) : (
                            <div className="space-y-2">
                              {m.recentProducts.map((p) => (
                                <div
                                  key={p.id}
                                  className="bg-neutral-900 border border-neutral-800 rounded-xl p-2.5 flex items-center justify-between text-xs"
                                >
                                  <div>
                                    <span className="font-semibold text-white block truncate max-w-[220px]">
                                      {p.name}
                                    </span>
                                    <span className="text-[11px] text-neutral-400">
                                      {p.stockOnHand} in stock · {p.status}
                                    </span>
                                  </div>
                                  <span className="font-bold text-emerald-400">
                                    ₦{p.priceNaira.toLocaleString()}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Orders list */}
                        <div className="space-y-3">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-2">
                            <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
                            Recent Orders ({m.stats.orderCount})
                          </h3>
                          {m.recentOrders.length === 0 ? (
                            <p className="text-xs text-neutral-500 italic">No orders received yet.</p>
                          ) : (
                            <div className="space-y-2">
                              {m.recentOrders.map((o) => (
                                <div
                                  key={o.id}
                                  className="bg-neutral-900 border border-neutral-800 rounded-xl p-2.5 flex items-center justify-between text-xs"
                                >
                                  <div>
                                    <span className="font-bold text-white block">
                                      Order #{o.orderNumber}
                                    </span>
                                    <span className="text-[11px] text-neutral-400">
                                      {o.orderStatus} · {o.paymentRoute || "DIRECT"}
                                    </span>
                                  </div>
                                  <div className="text-right">
                                    <span className="font-bold text-white block">
                                      ₦{o.totalNaira.toLocaleString()}
                                    </span>
                                    <span className={`text-[10px] font-bold ${o.paymentStatus === "PAID" ? "text-emerald-400" : "text-amber-400"}`}>
                                      {o.paymentStatus}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Create Merchant Store Modal */}
      {isCreateStoreOpen && (
        <div
          onClick={resetCreateStoreModal}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Create Merchant Store</h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Pre-build a store in 30 seconds and send the Claim Link on WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={resetCreateStoreModal}
                className="w-8 h-8 rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {csResult ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1">
                  <div className="text-sm font-bold text-emerald-300">
                    {csResult.businessName} is live!
                  </div>
                  <div className="text-xs text-neutral-300">
                    {csResult.storeUrl} · {csResult.productCount} {csResult.productCount === 1 ? "product" : "products"} added
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 space-y-1">
                  <div className="text-[11px] font-bold text-neutral-400 uppercase">Claim Link</div>
                  <div className="text-xs font-mono text-emerald-300 break-all">{csResult.claimUrl}</div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(csResult.claimUrl, "modal-claim")}
                    className="h-11 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {copiedText === "modal-claim" ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedText === "modal-claim" ? "Copied ✓" : "Copy Claim Link"}</span>
                  </button>

                  {csResult.whatsappShareUrl && (
                    <a
                      href={csResult.whatsappShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-11 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Send on WhatsApp</span>
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={resetCreateStoreModal}
                  className="w-full h-10 rounded-xl border border-neutral-700 text-neutral-300 text-xs font-bold hover:bg-neutral-800 cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreateStore} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">Business name *</label>
                    <input
                      type="text"
                      required
                      value={csBusinessName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCsBusinessName(val);
                        if (!csSlugTouched) {
                          setCsSlug(
                            val
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, "-")
                              .replace(/^-|-$/g, "")
                              .slice(0, 30)
                          );
                        }
                      }}
                      placeholder="e.g. Amara Studio"
                      className="w-full h-10 px-3 rounded-xl bg-neutral-950 border border-neutral-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">Store link (.ondar.ng) *</label>
                    <input
                      type="text"
                      required
                      value={csSlug}
                      onChange={(e) => {
                        setCsSlugTouched(true);
                        setCsSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                      }}
                      placeholder="amara-studio"
                      className="w-full h-10 px-3 rounded-xl bg-neutral-950 border border-neutral-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">WhatsApp number *</label>
                    <input
                      type="tel"
                      required
                      value={csWhatsapp}
                      onChange={(e) => setCsWhatsapp(e.target.value)}
                      placeholder="0803 000 0000"
                      className="w-full h-10 px-3 rounded-xl bg-neutral-950 border border-neutral-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">City</label>
                    <input
                      type="text"
                      value={csCity}
                      onChange={(e) => setCsCity(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-neutral-950 border border-neutral-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1">Brand color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={csBrandColor}
                        onChange={(e) => setCsBrandColor(e.target.value.toUpperCase())}
                        className="w-10 h-10 rounded-lg border border-neutral-800 bg-neutral-950 cursor-pointer p-0.5"
                      />
                      <span className="text-xs font-mono text-neutral-300">{csBrandColor}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-neutral-300">
                      Products &amp; Photos
                    </label>
                    <button
                      type="button"
                      onClick={handleAddEmptyProductRow}
                      className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-emerald-400 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add product</span>
                    </button>
                  </div>

                  {csProducts.length > 0 && (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {csProducts.map((prod, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center gap-2.5"
                        >
                          <label className="w-12 h-12 rounded-lg bg-neutral-900 border border-neutral-700 hover:border-emerald-500 flex items-center justify-center overflow-hidden shrink-0 cursor-pointer relative">
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleProductPhotoUpload(idx, f);
                                e.target.value = "";
                              }}
                            />
                            {prod.imageUrl ? (
                              <img src={prod.imageUrl} alt="Product" className="w-full h-full object-cover" />
                            ) : (
                              <ImageIcon className="w-4 h-4 text-neutral-500" />
                            )}
                          </label>

                          <div className="flex-1 min-w-0 grid grid-cols-12 gap-1.5">
                            <input
                              type="text"
                              value={prod.name}
                              onChange={(e) =>
                                setCsProducts((prev) =>
                                  prev.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it))
                                )
                              }
                              placeholder="Product name"
                              className="col-span-6 h-9 px-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                            />
                            <input
                              type="number"
                              value={prod.priceNaira}
                              onChange={(e) =>
                                setCsProducts((prev) =>
                                  prev.map((it, i) => (i === idx ? { ...it, priceNaira: e.target.value } : it))
                                )
                              }
                              placeholder="₦ Price"
                              className="col-span-4 h-9 px-2 rounded-lg bg-neutral-900 border border-neutral-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                            />
                            <input
                              type="number"
                              value={prod.stockOnHand}
                              onChange={(e) =>
                                setCsProducts((prev) =>
                                  prev.map((it, i) => (i === idx ? { ...it, stockOnHand: e.target.value } : it))
                                )
                              }
                              placeholder="Qty"
                              title="Stock"
                              className="col-span-2 h-9 px-1.5 rounded-lg bg-neutral-900 border border-neutral-800 text-xs text-neutral-300 focus:outline-none focus:border-emerald-500"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => setCsProducts((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove product"
                            className="p-1 text-neutral-500 hover:text-rose-400 cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-neutral-400">
                        Or paste WhatsApp list to auto-fill rows:
                      </span>
                      {csParsedProducts.length > 0 && (
                        <button
                          type="button"
                          onClick={handleParseTextIntoRows}
                          className="text-[11px] font-bold text-emerald-400 hover:underline cursor-pointer"
                        >
                          + Add {csParsedProducts.length} parsed items above
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={3}
                      value={csProductsText}
                      onChange={(e) => setCsProductsText(e.target.value)}
                      placeholder={"Canvas Tote Bag - ₦12,500 (5)\nLeather Slides - 18000"}
                      className="w-full p-2.5 rounded-xl bg-neutral-950 border border-neutral-800 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {csError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold">
                    {csError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={csSubmitting}
                  className="w-full h-11 rounded-xl bg-[#00A859] hover:bg-[#008f4c] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {csSubmitting ? "Creating store..." : "Create Store & Generate Claim Link"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {merchantToDelete && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mx-auto">
              <Trash2 className="w-6 h-6 stroke-[2]" />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-base font-bold text-white">
                Delete Merchant Account?
              </h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Are you sure you want to permanently delete{" "}
                <strong className="text-white">
                  {merchantToDelete.business?.name || merchantToDelete.email}
                </strong>{" "}
                ({merchantToDelete.email})?
              </p>
              <p className="text-[11px] text-rose-400/90 pt-1">
                This will delete their storefront, products, and order records. This action cannot be undone.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setMerchantToDelete(null)}
                disabled={isDeleting}
                className="flex-1 h-11 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteMerchant}
                disabled={isDeleting}
                className="flex-1 h-11 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg shadow-rose-950/40"
              >
                {isDeleting ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Yes, Delete Account</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
