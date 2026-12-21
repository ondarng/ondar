"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  Calendar,
  Phone,
  Mail,
  MapPin,
  Plus,
  Download,
  Pencil,
  Tag,
  StickyNote,
  X,
  Loader2,
  Trash2,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { MerchantBottomNav } from "@/components/merchant/MerchantBottomNav";
import { formatToWhatsappNumber } from "@/lib/phone";
import type { CustomerItem, CustomerSegment } from "@/lib/customers";

export type { CustomerItem, CustomerOrderSummary } from "@/lib/customers";

interface CustomersClientProps {
  businessName: string;
  storeSlug?: string;
  activePromos?: Array<{ code: string; label: string }>;
  initialCustomers: CustomerItem[];
}

const SEGMENT_META: Record<
  CustomerSegment,
  { label: string; badgeClass: string }
> = {
  vip: {
    label: "VIP",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  repeat: {
    label: "Repeat",
    badgeClass: "bg-[#E8F8EF] text-[#007A41] border-[#BBF7D0]",
  },
  at_risk: {
    label: "At-Risk",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  new: {
    label: "New",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  lead: {
    label: "Lead",
    badgeClass: "bg-neutral-100 text-neutral-600 border-neutral-200",
  },
};

function formatNaira(koboStr: string | number): string {
  const kobo = typeof koboStr === "string" ? parseInt(koboStr, 10) : koboStr;
  if (isNaN(kobo)) return "₦0";
  return `₦${(kobo / 100).toLocaleString("en-NG", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

function getInitials(name: string): string {
  if (!name) return "CU";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function CustomersClient({
  businessName,
  storeSlug = "",
  activePromos = [],
  initialCustomers,
}: CustomersClientProps) {
  const router = useRouter();
  const [customers, setCustomers] = useState<CustomerItem[]>(initialCustomers);
  const [search, setSearch] = useState("");
  const [segmentFilter, setSegmentFilter] = useState<"all" | CustomerSegment>("all");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(null);

  // Add/Edit Modal state
  const [modalCustomer, setModalCustomer] = useState<CustomerItem | "new" | null>(null);
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formTagsInput, setFormTagsInput] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [formState, setFormState] = useState("");
  const [formArea, setFormArea] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formMarketing, setFormMarketing] = useState(true);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // WhatsApp Re-engagement modal state
  const [waCustomer, setWaCustomer] = useState<CustomerItem | null>(null);
  const [waMessage, setWaMessage] = useState("");
  const [selectedPromoCode, setSelectedPromoCode] = useState("");

  const allTags = useMemo(() => {
    const seen = new Map<string, string>();
    for (const c of customers) {
      for (const t of c.tags || []) {
        const clean = t.trim();
        if (clean && !seen.has(clean.toLowerCase())) {
          seen.set(clean.toLowerCase(), clean);
        }
      }
    }
    return Array.from(seen.values());
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (segmentFilter !== "all" && c.segment !== segmentFilter) return false;
      if (
        tagFilter &&
        !(c.tags || []).some((t) => t.toLowerCase() === tagFilter.toLowerCase())
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const match =
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.email && c.email.toLowerCase().includes(q)) ||
          (c.tags || []).some((t) => t.toLowerCase().includes(q)) ||
          (c.notes && c.notes.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [customers, segmentFilter, tagFilter, search]);

  const segmentCounts = useMemo(() => {
    const counts = { all: customers.length, vip: 0, repeat: 0, at_risk: 0, new: 0, lead: 0 };
    for (const c of customers) {
      counts[c.segment] += 1;
    }
    return counts;
  }, [customers]);

  const openAddModal = () => {
    setModalCustomer("new");
    setFormName("");
    setFormPhone("");
    setFormEmail("");
    setFormTagsInput("");
    setFormNotes("");
    setFormState("");
    setFormArea("");
    setFormAddress("");
    setFormMarketing(true);
    setFormError(null);
  };

  const openEditModal = (c: CustomerItem) => {
    setModalCustomer(c);
    setFormName(c.name);
    setFormPhone(c.phone);
    setFormEmail(c.email || "");
    setFormTagsInput((c.tags || []).join(", "));
    setFormNotes(c.notes || "");
    setFormState(c.lastState || "");
    setFormArea(c.lastArea || "");
    setFormAddress(c.lastAddress || "");
    setFormMarketing(c.acceptsMarketing);
    setFormError(null);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSavingCustomer(true);

    const parsedTags = formTagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      if (modalCustomer === "new") {
        const res = await fetch("/api/customers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName,
            phone: formPhone,
            email: formEmail,
            tags: parsedTags,
            notes: formNotes,
            lastState: formState,
            lastArea: formArea,
            lastAddress: formAddress,
            acceptsMarketing: formMarketing,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || "Failed to save customer.");
        } else if (data.customer) {
          setCustomers((prev) => {
            const exists = prev.some((x) => x.id === data.customer.id);
            return exists
              ? prev.map((x) => (x.id === data.customer.id ? data.customer : x))
              : [data.customer, ...prev];
          });
          setModalCustomer(null);
        }
      } else if (modalCustomer) {
        const res = await fetch(`/api/customers/${modalCustomer.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName,
            email: formEmail,
            tags: parsedTags,
            notes: formNotes,
            lastState: formState,
            lastArea: formArea,
            lastAddress: formAddress,
            acceptsMarketing: formMarketing,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || "Failed to update customer.");
        } else if (data.customer) {
          setCustomers((prev) =>
            prev.map((x) => (x.id === data.customer.id ? data.customer : x))
          );
          setModalCustomer(null);
        }
      }
    } catch {
      setFormError("Network error saving customer.");
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    setSavingCustomer(true);
    try {
      const res = await fetch(`/api/customers/${id}`, { method: "DELETE" });
      if (res.ok) {
        setCustomers((prev) => prev.filter((c) => c.id !== id));
        setModalCustomer(null);
      }
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Name",
      "Phone",
      "Email",
      "Segment",
      "Total Orders",
      "Total Spent (NGN)",
      "Tags",
      "State",
      "Area",
      "Notes",
    ];
    const escape = (v: string | number | null | undefined) => {
      const s = String(v ?? "").replace(/"/g, '""');
      return `"${s}"`;
    };
    const rows = filteredCustomers.map((c) =>
      [
        escape(c.name),
        escape(c.phone),
        escape(c.email || ""),
        escape(SEGMENT_META[c.segment].label),
        c.totalOrders,
        Math.round(Number(c.totalSpentKobo) / 100),
        escape((c.tags || []).join("; ")),
        escape(c.lastState || ""),
        escape(c.lastArea || ""),
        escape(c.notes || ""),
      ].join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(storeSlug || "ondar").toLowerCase()}-customers.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openWhatsAppComposer = (c: CustomerItem) => {
    const firstName = c.name.split(" ")[0] || c.name;
    const storeLink = storeSlug ? `https://${storeSlug}.ondar.ng` : "";
    setWaCustomer(c);
    setSelectedPromoCode("");
    setWaMessage(
      `Hi ${firstName}! Thank you for shopping with ${businessName}.${
        storeLink ? ` Check out our latest arrivals here: ${storeLink}` : ""
      }`
    );
  };

  const applyPromoToMessage = (promoCode: string) => {
    setSelectedPromoCode(promoCode);
    if (!waCustomer) return;
    const firstName = waCustomer.name.split(" ")[0] || waCustomer.name;
    const promoObj = activePromos.find((p) => p.code === promoCode);
    const link = storeSlug
      ? `https://${storeSlug}.ondar.ng${promoCode ? `?promo=${encodeURIComponent(promoCode)}` : ""}`
      : "";
    if (promoObj) {
      setWaMessage(
        `Hi ${firstName}! Here is a special ${promoObj.label} offer from ${businessName} (code: ${promoObj.code}). Shop directly with your discount applied: ${link}`
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFDFD] antialiased text-neutral-900 pb-28">
      <div className="w-full max-w-[440px] mx-auto px-4 pt-4 flex flex-col">
        {/* Top Header */}
        <header className="flex items-center justify-between py-2 mb-3">
          <div className="flex items-center gap-2.5">
            <Link
              href="/more"
              className="p-2 -ml-2 rounded-xl text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-lg font-black text-neutral-900 tracking-tight">Customers</h1>
              <p className="text-[11px] text-neutral-500 font-medium">
                {customers.length} total · {segmentCounts.vip + segmentCounts.repeat} repeat/VIP
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {customers.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                title="Export CSV"
                className="h-9 px-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={openAddModal}
              className="h-9 px-3 rounded-xl bg-[#00A859] hover:bg-[#00964E] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </header>

        {/* Search Bar */}
        <div className="relative mb-3">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, tag, or notes..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-neutral-200 bg-white text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#00A859] shadow-2xs transition-colors"
          />
        </div>

        {/* Segment Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 no-scrollbar">
          {(
            [
              { id: "all", label: `All (${segmentCounts.all})` },
              { id: "vip", label: `VIP (${segmentCounts.vip})` },
              { id: "repeat", label: `Repeat (${segmentCounts.repeat})` },
              { id: "at_risk", label: `At-Risk (${segmentCounts.at_risk})` },
              { id: "new", label: `New (${segmentCounts.new})` },
              { id: "lead", label: `Leads (${segmentCounts.lead})` },
            ] as const
          ).map((seg) => (
            <button
              key={seg.id}
              type="button"
              onClick={() => setSegmentFilter(seg.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap border transition-colors cursor-pointer ${
                segmentFilter === seg.id
                  ? "bg-neutral-900 text-white border-neutral-900"
                  : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300"
              }`}
            >
              {seg.label}
            </button>
          ))}
        </div>

        {/* Custom Tag Filter Chips (only shown when merchant has created tags) */}
        {allTags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-3 no-scrollbar">
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider shrink-0">
              Tags:
            </span>
            {allTags.map((tag) => {
              const active = tagFilter?.toLowerCase() === tag.toLowerCase();
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setTagFilter(active ? null : tag)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#00A859] text-white border-[#00A859]"
                      : "bg-[#F0FDF4] text-[#007A41] border-[#BBF7D0]"
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        )}

        {/* Customers List */}
        {filteredCustomers.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-8 text-center shadow-2xs my-2">
            <div className="w-12 h-12 rounded-2xl bg-neutral-100 text-neutral-400 flex items-center justify-center mx-auto mb-3">
              <ShoppingBag className="w-6 h-6 stroke-[1.75]" />
            </div>
            <p className="text-sm font-bold text-neutral-900">
              {search || segmentFilter !== "all" || tagFilter
                ? "No matching customers"
                : "No customers recorded yet"}
            </p>
            <p className="text-xs text-neutral-500 mt-1 max-w-[260px] mx-auto leading-relaxed">
              {search || segmentFilter !== "all" || tagFilter
                ? "Try clearing your search or switching segments."
                : "Customers appear automatically when buyers order, or tap Add to save a WhatsApp/IG lead."}
            </p>
          </div>
        ) : (
          <div className="space-y-3 mt-1">
            {filteredCustomers.map((customer) => {
              const isExpanded = expandedCustomerId === customer.id;
              const seg = SEGMENT_META[customer.segment];
              const waNum = formatToWhatsappNumber(customer.phone);

              return (
                <div
                  key={customer.id}
                  className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs overflow-hidden transition-all"
                >
                  {/* Customer Header Row */}
                  <div
                    onClick={() =>
                      setExpandedCustomerId(isExpanded ? null : customer.id)
                    }
                    className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-neutral-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#00A859]/15 to-[#00A859]/5 border border-[#00A859]/20 text-[#00A859] font-black text-xs flex items-center justify-center flex-shrink-0">
                        {getInitials(customer.name)}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-bold text-neutral-900 truncate">
                            {customer.name}
                          </p>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wide border ${seg.badgeClass}`}
                          >
                            {seg.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-neutral-500 mt-0.5">
                          <span className="font-mono text-[11px]">{customer.phone}</span>
                          {customer.lastArea && (
                            <>
                              <span>·</span>
                              <span className="truncate text-[11px]">{customer.lastArea}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right flex items-center gap-2 flex-shrink-0">
                      <div>
                        <p className="text-xs font-black text-neutral-900">
                          {formatNaira(customer.totalSpentKobo)}
                        </p>
                        <p className="text-[10px] text-neutral-500 font-semibold">
                          {customer.totalOrders}{" "}
                          {customer.totalOrders === 1 ? "order" : "orders"}
                        </p>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${
                          isExpanded ? "rotate-180 text-neutral-700" : ""
                        }`}
                      />
                    </div>
                  </div>

                  {/* Expanded CRM View */}
                  {isExpanded && (
                    <div className="border-t border-neutral-100 bg-neutral-50/50 p-3.5 space-y-3">
                      {/* Quick Insights Grid */}
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-white border border-neutral-200/70 rounded-xl p-2 text-center">
                          <p className="text-[10px] text-neutral-400 font-semibold">Avg Order</p>
                          <p className="text-xs font-black text-neutral-900 mt-0.5">
                            {formatNaira(customer.avgOrderKobo)}
                          </p>
                        </div>
                        <div className="bg-white border border-neutral-200/70 rounded-xl p-2 text-center">
                          <p className="text-[10px] text-neutral-400 font-semibold">Last Seen</p>
                          <p className="text-xs font-black text-neutral-900 mt-0.5">
                            {customer.daysSinceLastOrder === null
                              ? "Lead"
                              : customer.daysSinceLastOrder === 0
                              ? "Today"
                              : `${customer.daysSinceLastOrder}d ago`}
                          </p>
                        </div>
                        <div className="bg-white border border-neutral-200/70 rounded-xl p-2 text-center">
                          <p className="text-[10px] text-neutral-400 font-semibold">Marketing</p>
                          <p className="text-xs font-black text-neutral-900 mt-0.5">
                            {customer.acceptsMarketing ? "Opted In" : "Opted Out"}
                          </p>
                        </div>
                      </div>

                      {/* Saved Delivery Address */}
                      {(customer.lastState || customer.lastArea || customer.lastAddress) && (
                        <div className="bg-white border border-neutral-200/70 rounded-xl p-2.5 flex items-start gap-2 text-xs">
                          <MapPin className="w-3.5 h-3.5 text-[#00A859] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold text-neutral-400 uppercase">
                              Saved Delivery Address
                            </p>
                            <p className="text-neutral-800 font-medium">
                              {[customer.lastAddress, customer.lastArea, customer.lastState]
                                .filter(Boolean)
                                .join(", ")}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Tags & Private Notes */}
                      {((customer.tags && customer.tags.length > 0) || customer.notes) && (
                        <div className="bg-white border border-neutral-200/70 rounded-xl p-2.5 space-y-2 text-xs">
                          {customer.tags && customer.tags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Tag className="w-3 h-3 text-neutral-400" />
                              {customer.tags.map((t) => (
                                <span
                                  key={t}
                                  className="px-2 py-0.5 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[10px] font-bold text-[#007A41]"
                                >
                                  #{t}
                                </span>
                              ))}
                            </div>
                          )}
                          {customer.notes && (
                            <div className="flex items-start gap-1.5 text-neutral-700">
                              <StickyNote className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                              <p className="text-xs leading-snug">{customer.notes}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Top Purchased Items */}
                      {customer.topItems && customer.topItems.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider px-0.5">
                            Frequently Bought
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {customer.topItems.map((it) => (
                              <span
                                key={it.name}
                                className="px-2.5 py-1 rounded-lg bg-white border border-neutral-200 text-[11px] font-semibold text-neutral-800"
                              >
                                {it.name} ×{it.count}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Actions Row */}
                      <div className="flex items-center gap-2 pt-0.5">
                        {waNum && (
                          <button
                            type="button"
                            onClick={() => openWhatsAppComposer(customer)}
                            className="flex-1 h-9 px-3 rounded-xl bg-[#00A859] hover:bg-[#00964E] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </button>
                        )}
                        <a
                          href={`tel:${customer.phone}`}
                          className="h-9 px-3 rounded-xl bg-white border border-neutral-200 hover:bg-neutral-100 text-neutral-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Call</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => openEditModal(customer)}
                          className="h-9 px-3 rounded-xl bg-white border border-neutral-200 hover:bg-neutral-100 text-neutral-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </div>

                      {customer.email && (
                        <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 px-1">
                          <Mail className="w-3 h-3 text-neutral-400" />
                          <span>{customer.email}</span>
                        </div>
                      )}

                      {/* Recent Orders */}
                      <div className="space-y-1.5 pt-1">
                        <p className="text-[11px] font-extrabold text-neutral-400 uppercase tracking-wider px-0.5">
                          Recent Orders
                        </p>
                        {customer.recentOrders.length === 0 ? (
                          <p className="text-xs text-neutral-400 px-1">No orders placed yet.</p>
                        ) : (
                          customer.recentOrders.map((ord) => (
                            <div
                              key={ord.id}
                              onClick={() => router.push(`/orders?selected=${ord.id}`)}
                              className="p-2.5 rounded-xl bg-white border border-neutral-200/70 hover:border-[#00A859]/40 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-extrabold text-neutral-900">
                                    #{ord.orderNumber}
                                  </span>
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-neutral-100 text-neutral-600 capitalize">
                                    {ord.orderStatus.toLowerCase().replace(/_/g, " ")}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 text-[10px] text-neutral-400 mt-0.5">
                                  <Calendar className="w-2.5 h-2.5" />
                                  <span>
                                    {new Date(ord.createdAt).toLocaleDateString("en-NG", {
                                      day: "numeric",
                                      month: "short",
                                    })}
                                  </span>
                                  {ord.deliveryArea && (
                                    <>
                                      <span>·</span>
                                      <span className="truncate">{ord.deliveryArea}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 flex-shrink-0">
                                <span className="text-xs font-black text-neutral-900">
                                  {formatNaira(ord.totalKobo)}
                                </span>
                                <ChevronRight className="w-3.5 h-3.5 text-neutral-300" />
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Customer Modal */}
      {modalCustomer && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3">
          <form
            onSubmit={handleSaveCustomer}
            className="w-full max-w-[420px] max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-5 space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-neutral-900">
                {modalCustomer === "new" ? "Add Customer / Lead" : "Edit Customer"}
              </h3>
              <button
                type="button"
                onClick={() => setModalCustomer(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. Amaka Okafor"
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Phone / WhatsApp *
              </label>
              <input
                type="tel"
                required
                disabled={modalCustomer !== "new"}
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="e.g. 08031234567"
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-sm disabled:bg-neutral-100 focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">Email</label>
              <input
                type="email"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="Optional"
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Tags / Groups (comma-separated)
              </label>
              <input
                type="text"
                value={formTagsInput}
                onChange={(e) => setFormTagsInput(e.target.value)}
                placeholder="e.g. Wholesale, Lekki, Size M"
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">State</label>
                <input
                  type="text"
                  value={formState}
                  onChange={(e) => setFormState(e.target.value)}
                  placeholder="e.g. Lagos"
                  className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">Area</label>
                <input
                  type="text"
                  value={formArea}
                  onChange={(e) => setFormArea(e.target.value)}
                  placeholder="e.g. Lekki Phase 1"
                  className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Delivery Address
              </label>
              <input
                type="text"
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                placeholder="Street / landmark"
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Private Notes
              </label>
              <textarea
                rows={2}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Preferences, sizing, delivery instructions..."
                className="w-full p-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-neutral-700">
              <input
                type="checkbox"
                checked={formMarketing}
                onChange={(e) => setFormMarketing(e.target.checked)}
                className="accent-[#00A859] w-4 h-4"
              />
              <span>Opted in to promo &amp; new-drop updates</span>
            </label>

            {formError && <p className="text-xs text-red-600 font-semibold">{formError}</p>}

            <div className="flex items-center gap-2 pt-1">
              {modalCustomer !== "new" && (
                <button
                  type="button"
                  disabled={savingCustomer}
                  onClick={() => handleDeleteCustomer(modalCustomer.id)}
                  className="h-11 px-3.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                disabled={savingCustomer}
                className="flex-1 h-11 rounded-xl bg-[#00A859] hover:bg-[#00964E] disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {savingCustomer && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Save Customer</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* WhatsApp Re-Engagement Composer Modal */}
      {waCustomer && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3">
          <div className="w-full max-w-[420px] rounded-3xl bg-white p-5 space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-neutral-900">
                Message {waCustomer.name.split(" ")[0]}
              </h3>
              <button
                type="button"
                onClick={() => setWaCustomer(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activePromos.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-neutral-500">
                  Attach an active promo link:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activePromos.map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => applyPromoToMessage(p.code)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                        selectedPromoCode === p.code
                          ? "bg-[#00A859] border-[#00A859] text-white"
                          : "bg-[#F0FDF4] border-[#BBF7D0] text-[#007A41]"
                      }`}
                    >
                      {p.code} ({p.label})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <textarea
              rows={4}
              value={waMessage}
              onChange={(e) => setWaMessage(e.target.value)}
              className="w-full p-3 rounded-xl border border-neutral-200 text-xs leading-relaxed focus:outline-none focus:border-[#00A859]"
            />

            <a
              href={`https://wa.me/${formatToWhatsappNumber(waCustomer.phone)}?text=${encodeURIComponent(
                waMessage
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setWaCustomer(null)}
              className="w-full h-11 rounded-xl bg-[#00A859] hover:bg-[#00964E] text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <WhatsAppIcon className="w-4 h-4" />
              <span>Open in WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* 5-Tab Merchant Bottom Nav */}
      <MerchantBottomNav active="more" />
    </div>
  );
}
