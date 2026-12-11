"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { generateIdempotencyKey } from "@/lib/idempotency";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { MerchantBottomNav } from "@/components/merchant/MerchantBottomNav";
import { formatToWhatsappNumber } from "@/lib/phone";
import type { DebtItem } from "@/lib/debts";

interface DebtsClientProps {
  businessName: string;
  bankDetails: {
    bankName: string;
    accountNumber: string;
    accountName: string;
  } | null;
  initialDebts: DebtItem[];
}

function formatNaira(koboStr: string | number): string {
  const kobo = typeof koboStr === "string" ? Number(koboStr) : koboStr;
  if (!Number.isFinite(kobo)) return "₦0";
  return `₦${Math.round(kobo / 100).toLocaleString("en-NG")}`;
}

export function DebtsClient({
  businessName,
  bankDetails,
  initialDebts,
}: DebtsClientProps) {
  const [debts, setDebts] = useState<DebtItem[]>(initialDebts);
  const [tab, setTab] = useState<"open" | "overdue" | "paid" | "all">("open");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // New Debt Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [description, setDescription] = useState("");
  const [totalNaira, setTotalNaira] = useState("");
  const [depositNaira, setDepositNaira] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [savingAdd, setSavingAdd] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Record Repayment Modal
  const [repayTarget, setRepayTarget] = useState<DebtItem | null>(null);
  const [repayNaira, setRepayNaira] = useState("");
  const [repayNote, setRepayNote] = useState("");
  const [savingRepay, setSavingRepay] = useState(false);
  const [repayError, setRepayError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const addIdempotencyKeyRef = useRef<string>(generateIdempotencyKey());
  const repayIdempotencyKeyRef = useRef<string>(generateIdempotencyKey());

  const summary = useMemo(() => {
    let totalOwedKobo = 0;
    let overdueCount = 0;
    let openCount = 0;
    for (const d of debts) {
      if (d.status !== "PAID") {
        openCount += 1;
        totalOwedKobo += Number(d.remainingKobo || 0);
        if (d.isOverdue) overdueCount += 1;
      }
    }
    return { totalOwedKobo, overdueCount, openCount };
  }, [debts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return debts.filter((d) => {
      if (tab === "open" && d.status === "PAID") return false;
      if (tab === "overdue" && (!d.isOverdue || d.status === "PAID")) return false;
      if (tab === "paid" && d.status !== "PAID") return false;
      if (!q) return true;
      return (
        d.customerName.toLowerCase().includes(q) ||
        (d.customerPhone && d.customerPhone.toLowerCase().includes(q)) ||
        d.description.toLowerCase().includes(q)
      );
    });
  }, [debts, tab, search]);

  const handleCreateDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    setSavingAdd(true);
    try {
      const res = await fetch("/api/debts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: addIdempotencyKeyRef.current,
          customerName,
          customerPhone,
          description,
          totalAmountKobo: Math.round(Number(totalNaira || 0) * 100),
          initialPaidKobo: depositNaira ? Math.round(Number(depositNaira) * 100) : 0,
          dueDate: dueDate || null,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddError(data.error || "Could not save debt.");
      } else if (data.debt) {
        addIdempotencyKeyRef.current = generateIdempotencyKey();
        setDebts((prev) => {
          const exists = prev.some((d) => d.id === data.debt.id);
          return exists ? prev : [data.debt, ...prev];
        });
        setCustomerName("");
        setCustomerPhone("");
        setDescription("");
        setTotalNaira("");
        setDepositNaira("");
        setDueDate("");
        setNote("");
        setShowAddModal(false);
      }
    } catch {
      setAddError("Network error saving debt.");
    } finally {
      setSavingAdd(false);
    }
  };

  const handleRecordPayment = async (markPaid = false) => {
    if (!repayTarget) return;
    setRepayError(null);
    setSavingRepay(true);
    try {
      const res = await fetch(`/api/debts/${repayTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          markPaid
            ? {
                idempotencyKey: repayIdempotencyKeyRef.current,
                markPaid: true,
                paymentNote: repayNote,
              }
            : {
                idempotencyKey: repayIdempotencyKeyRef.current,
                paymentAmountKobo: Math.round(Number(repayNaira || 0) * 100),
                paymentNote: repayNote,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setRepayError(data.error || "Failed to record payment.");
      } else if (data.debt) {
        repayIdempotencyKeyRef.current = generateIdempotencyKey();
        setDebts((prev) => prev.map((d) => (d.id === data.debt.id ? data.debt : d)));
        setRepayTarget(null);
        setRepayNaira("");
        setRepayNote("");
      }
    } catch {
      setRepayError("Network error recording payment.");
    } finally {
      setSavingRepay(false);
    }
  };

  const handleDeleteDebt = async (id: string) => {
    setDeleteError(null);
    const previousDebts = debts;
    setDebts((prev) => prev.filter((d) => d.id !== id));
    try {
      const res = await fetch(`/api/debts/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setDebts(previousDebts);
        setDeleteError(data.error || "Could not delete debt record. Please try again.");
      }
    } catch {
      setDebts(previousDebts);
      setDeleteError("Network error deleting debt record. Changes were reverted.");
    }
  };

  const buildReminderUrl = (d: DebtItem) => {
    const wa = formatToWhatsappNumber(d.customerPhone || "");
    if (!wa) return null;
    const firstName = d.customerName.split(" ")[0] || d.customerName;
    const bankLine = bankDetails
      ? `\n\nTransfer to:\n${bankDetails.bankName} — ${bankDetails.accountNumber}\n${bankDetails.accountName}`
      : "";
    const msg = `Hi ${firstName}, friendly reminder from ${businessName} regarding your balance of ${formatNaira(
      d.remainingKobo
    )} for "${d.description}".${bankLine}\n\nPlease share your receipt once sent. Thank you!`;
    return `https://wa.me/${wa}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="min-h-screen bg-[#FDFDFD] antialiased text-neutral-900 pb-28">
      <div className="w-full max-w-[440px] mx-auto px-4 pt-4 space-y-4">
        {/* Header */}
        <header className="flex items-center justify-between py-2">
          <div className="flex items-center gap-2.5">
            <Link
              href="/more"
              className="p-2 -ml-2 rounded-xl text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-lg font-black text-neutral-900 tracking-tight">
                Debt &amp; Credit Book
              </h1>
              <p className="text-[11px] text-neutral-500 font-medium">
                Track balances, deposits &amp; IOUs
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              addIdempotencyKeyRef.current = generateIdempotencyKey();
              setAddError(null);
              setShowAddModal(true);
            }}
            className="h-9 px-3 rounded-xl bg-[#00A859] hover:bg-[#00964E] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Record</span>
          </button>
        </header>

        {deleteError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center justify-between gap-2">
            <span>{deleteError}</span>
            <button type="button" onClick={() => setDeleteError(null)} className="text-red-500 hover:text-red-700">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-neutral-900 text-white rounded-2xl p-3">
            <p className="text-[10px] text-neutral-400 font-semibold">Owed to you</p>
            <p className="text-base font-black mt-0.5 text-emerald-400">
              {formatNaira(summary.totalOwedKobo)}
            </p>
          </div>
          <div className="bg-white border border-neutral-200 rounded-2xl p-3">
            <p className="text-[10px] text-neutral-400 font-semibold">Open</p>
            <p className="text-base font-black mt-0.5 text-neutral-900">{summary.openCount}</p>
          </div>
          <div className="bg-white border border-neutral-200 rounded-2xl p-3">
            <p className="text-[10px] text-neutral-400 font-semibold">Overdue</p>
            <p
              className={`text-base font-black mt-0.5 ${
                summary.overdueCount > 0 ? "text-red-600" : "text-neutral-900"
              }`}
            >
              {summary.overdueCount}
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, phone, or item..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-neutral-200 bg-white text-sm placeholder:text-neutral-400 focus:outline-none focus:border-[#00A859]"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {(
            [
              { id: "open", label: "Unpaid & Partial" },
              { id: "overdue", label: `Overdue (${summary.overdueCount})` },
              { id: "paid", label: "Settled" },
              { id: "all", label: "All" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
                tab === t.id
                  ? "bg-neutral-900 text-white border-neutral-900"
                  : "bg-white text-neutral-600 border-neutral-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* List */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-[#E8F8EF] text-[#00A859] flex items-center justify-center mx-auto">
              <Wallet className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-neutral-900">No records here</p>
            <p className="text-xs text-neutral-500">
              Tap Record to track customers who paid a deposit or bought on credit.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((d) => {
              const totalNum = Number(d.totalAmountKobo);
              const paidNum = Number(d.paidAmountKobo);
              const pct = totalNum > 0 ? Math.min(100, Math.round((paidNum / totalNum) * 100)) : 0;
              const isExpanded = expandedId === d.id;
              const reminderUrl = buildReminderUrl(d);

              return (
                <div
                  key={d.id}
                  className="bg-white border border-neutral-200/90 rounded-2xl p-4 space-y-3 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-bold text-neutral-900 truncate">
                          {d.customerName}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            d.status === "PAID"
                              ? "bg-[#E8F8EF] text-[#007A41]"
                              : d.isOverdue
                              ? "bg-red-50 text-red-700 border border-red-200"
                              : d.status === "PARTIAL"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : "bg-neutral-100 text-neutral-700"
                          }`}
                        >
                          {d.status === "PAID"
                            ? "Paid"
                            : d.isOverdue
                            ? "Overdue"
                            : d.status === "PARTIAL"
                            ? "Partial"
                            : "Unpaid"}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 mt-0.5">{d.description}</p>
                      {d.dueDate && (
                        <p className="text-[11px] text-neutral-400 mt-1 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Due{" "}
                          {new Date(d.dueDate).toLocaleDateString("en-NG", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-xs font-black text-neutral-900">
                        {d.status === "PAID" ? "Settled" : `${formatNaira(d.remainingKobo)} left`}
                      </p>
                      <p className="text-[10px] text-neutral-400">
                        of {formatNaira(d.totalAmountKobo)}
                      </p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          d.status === "PAID" ? "bg-[#00A859]" : "bg-amber-500"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-neutral-400">
                      <span>Paid: {formatNaira(d.paidAmountKobo)}</span>
                      <span>{pct}%</span>
                    </div>
                  </div>

                  {/* Action Row */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {d.status !== "PAID" && (
                      <button
                        type="button"
                        onClick={() => {
                          setRepayTarget(d);
                          setRepayNaira("");
                          setRepayNote("");
                          setRepayError(null);
                        }}
                        className="flex-1 h-9 px-3 rounded-xl bg-[#00A859] hover:bg-[#00964E] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Record Payment</span>
                      </button>
                    )}

                    {d.status !== "PAID" && reminderUrl && (
                      <a
                        href={reminderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 px-3 rounded-xl bg-[#E8F8EF] hover:bg-[#DCFCE7] text-[#007A41] text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <WhatsAppIcon className="w-3.5 h-3.5" />
                        <span>Remind</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : d.id)}
                      className="h-9 px-2.5 rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-50 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <span>History ({d.payments.length})</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteDebt(d.id)}
                      className="h-9 w-9 rounded-xl border border-neutral-200 text-neutral-400 hover:text-red-600 flex items-center justify-center cursor-pointer"
                      title="Delete record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="pt-2 border-t border-neutral-100 space-y-1.5">
                      {d.note && (
                        <p className="text-[11px] text-neutral-600 italic">Note: {d.note}</p>
                      )}
                      {d.payments.length === 0 ? (
                        <p className="text-[11px] text-neutral-400">No payments recorded yet.</p>
                      ) : (
                        d.payments.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between text-[11px] bg-neutral-50 px-2.5 py-1.5 rounded-lg"
                          >
                            <span className="font-bold text-[#007A41]">
                              +{formatNaira(p.amountKobo)}
                              {p.note ? ` · ${p.note}` : ""}
                            </span>
                            <span className="text-neutral-400">
                              {new Date(p.paidAt).toLocaleDateString("en-NG", {
                                day: "numeric",
                                month: "short",
                              })}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Debt Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3">
          <form
            onSubmit={handleCreateDebt}
            className="w-full max-w-[420px] max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-5 space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-neutral-900">Record Credit / Balance</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Chinedu Eze"
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                WhatsApp / Phone (for reminders)
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="e.g. 08031234567"
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Item / Reason *
              </label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. 2x Silk Boubou Gown"
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Total Price (₦) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={totalNaira}
                  onChange={(e) => setTotalNaira(e.target.value)}
                  placeholder="30000"
                  className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#00A859]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Deposit Paid (₦)
                </label>
                <input
                  type="number"
                  min={0}
                  value={depositNaira}
                  onChange={(e) => setDepositNaira(e.target.value)}
                  placeholder="0"
                  className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#00A859]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Promise / Due Date (Optional)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">Notes</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Balance promised on Friday"
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
              />
            </div>

            {addError && <p className="text-xs text-red-600 font-semibold">{addError}</p>}

            <button
              type="submit"
              disabled={savingAdd}
              className="w-full h-11 rounded-xl bg-[#00A859] hover:bg-[#00964E] disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              {savingAdd && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Record</span>
            </button>
          </form>
        </div>
      )}

      {/* Record Repayment Modal */}
      {repayTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3">
          <div className="w-full max-w-[400px] rounded-3xl bg-white p-5 space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-neutral-900">Record Payment</h3>
                <p className="text-xs text-neutral-500">
                  {repayTarget.customerName} · Remaining:{" "}
                  <strong>{formatNaira(repayTarget.remainingKobo)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRepayTarget(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Amount Received (₦)
              </label>
              <input
                type="number"
                min={1}
                value={repayNaira}
                onChange={(e) => setRepayNaira(e.target.value)}
                placeholder={String(Math.round(Number(repayTarget.remainingKobo) / 100))}
                className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm focus:outline-none focus:border-[#00A859]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Note (Optional)
              </label>
              <input
                type="text"
                value={repayNote}
                onChange={(e) => setRepayNote(e.target.value)}
                placeholder="e.g. OPay transfer"
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 text-xs focus:outline-none focus:border-[#00A859]"
              />
            </div>

            {repayError && <p className="text-xs text-red-600 font-semibold">{repayError}</p>}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={savingRepay}
                onClick={() => handleRecordPayment(true)}
                className="h-11 px-3.5 rounded-xl border border-[#00A859]/40 bg-[#F0FDF4] text-[#007A41] text-xs font-bold cursor-pointer"
              >
                Mark Fully Paid
              </button>
              <button
                type="button"
                disabled={savingRepay || !repayNaira}
                onClick={() => handleRecordPayment(false)}
                className="flex-1 h-11 rounded-xl bg-[#00A859] hover:bg-[#00964E] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {savingRepay && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Save Payment</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <MerchantBottomNav active="more" />
    </div>
  );
}
