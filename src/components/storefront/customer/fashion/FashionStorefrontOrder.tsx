"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, Loader2, Printer, RefreshCw, Star } from "lucide-react";
import { CartProvider } from "@/context/StorefrontCartContext";
import { getOrderPresentationState } from "@/lib/orderPresentation";
import {
  formatNigerianDisplayPhone,
  formatToWhatsappNumber,
  getWhatsappChatUrl,
} from "@/lib/phone";
import { captureReceiptElementAsPng } from "@/lib/receiptImage";
import { getOrderTrackingUrl } from "@/lib/urls";
import { formatTrackingCode } from "@/lib/trackingCode";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { StorefrontFloatingWhatsapp } from "../../StorefrontFloatingWhatsapp";
import type { OrderDetails } from "../StorefrontOrderClient";
import {
  FASHION_EDITORIAL_FONT,
  FashionFooter,
  FashionHeader,
  FashionPolicyModal,
  buildFashionHref,
} from "./FashionShell";

export interface FashionStorefrontOrderProps {
  businessName: string;
  storeSlug: string;
  city?: string;
  state?: string;
  tagline?: string | null;
  whatsappNumber?: string;
  phoneNumber?: string;
  instagram?: string | null;
  tiktok?: string | null;
  twitter?: string | null;
  returnPolicy?: string | null;
  pickupAddress?: string;
  pickupInstructions?: string;
  logoUrl?: string | null;
  brandColor?: string | null;
  initialOrder: OrderDetails;
  referenceFromUrl?: string;
  showReviews?: boolean;
  initialReview?: {
    id: string;
    rating: number;
    comment: string | null;
    merchantReply: string | null;
    createdAt: string;
  } | null;
  previewTemplate?: string;
}

export function FashionStorefrontOrder(props: FashionStorefrontOrderProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <FashionOrderInner {...props} />
    </CartProvider>
  );
}

function FashionOrderInner({
  businessName,
  storeSlug,
  brandColor,
  city = "Lagos",
  state = "Lagos",
  whatsappNumber,
  phoneNumber,
  instagram,
  tiktok,
  twitter,
  returnPolicy,
  pickupAddress,
  pickupInstructions,
  logoUrl,
  initialOrder,
  referenceFromUrl,
  showReviews = true,
  initialReview = null,
  previewTemplate,
}: FashionStorefrontOrderProps) {
  const [order, setOrder] = useState<OrderDetails>(initialOrder);
  const theme = resolveStorefrontAccent(brandColor);
  const hasCustomAccent = Boolean(brandColor && brandColor.trim());
  const [policyOpen, setPolicyOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isClaimingPayment, setIsClaimingPayment] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(new Date());
  const receiptCardRef = useRef<HTMLDivElement | null>(null);
  const [isSavingReceipt, setIsSavingReceipt] = useState(false);

  const safeLogoSrc =
    logoUrl && /^https?:\/\//i.test(logoUrl)
      ? `/api/images/logo/${encodeURIComponent(storeSlug)}`
      : logoUrl || null;

  // Verified Buyer Review state
  const [submittedReview, setSubmittedReview] = useState(initialReview);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 1800);
  };

  const refreshOrder = useCallback(
    async (isManual = false) => {
      if (isManual) setIsRefreshing(true);
      try {
        const res = await fetch(`/api/orders/track/${order.publicToken}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.order) {
            setOrder((prev) => ({
              ...prev,
              ...data.order,
              bankDetails: data.order.bankDetails || prev.bankDetails,
            }));
            setLastRefreshedAt(new Date());
          }
        }
      } catch {
        // ignore transient refresh error
      } finally {
        if (isManual) setIsRefreshing(false);
      }
    },
    [order.publicToken]
  );

  useEffect(() => {
    if (order.orderStatus === "COMPLETED" || order.orderStatus === "CANCELLED") {
      return;
    }
    const interval = setInterval(() => {
      refreshOrder(false);
    }, 12000);
    return () => clearInterval(interval);
  }, [order.orderStatus, refreshOrder]);

  useEffect(() => {
    if (referenceFromUrl && order.paymentStatus !== "PAID") {
      setIsVerifying(true);
      fetch(`/api/payments/verify?reference=${encodeURIComponent(referenceFromUrl)}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.order) {
            setOrder((prev) => ({
              ...prev,
              paymentStatus: data.order.paymentStatus || "PAID",
              orderStatus: data.order.orderStatus || prev.orderStatus,
            }));
          }
        })
        .catch(() => {})
        .finally(() => setIsVerifying(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referenceFromUrl]);

  const handleMarkPaymentSent = async () => {
    setIsClaimingPayment(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/payment-sent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicToken: order.publicToken }),
      });
      if (res.ok) {
        setOrder((prev) => ({ ...prev, orderStatus: "PAYMENT_SENT" }));
        showToast("Transfer noted · Merchant notified");
        await refreshOrder(false);
      } else {
        showToast("Could not update payment status");
      }
    } catch {
      showToast("Network error reporting payment");
    } finally {
      setIsClaimingPayment(false);
    }
  };

  const handleCompletePaystackPayment = async () => {
    setIsPaying(true);
    try {
      const res = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          orderNumber: order.orderNumber,
          publicToken: order.publicToken,
        }),
      });
      const data = await res.json();
      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
      } else {
        showToast(data.error || "Unable to initialize payment");
        setIsPaying(false);
      }
    } catch {
      showToast("Network error initializing payment");
      setIsPaying(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    setIsSubmittingReview(true);
    try {
      const res = await fetch(`/api/orders/track/${order.publicToken}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: reviewRating,
          comment: reviewComment.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error || "Could not submit review.");
      } else if (data.review) {
        setSubmittedReview(data.review);
      }
    } catch {
      setReviewError("Network error submitting review.");
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const formatNaira = (koboStr: string) => {
    const val = Math.max(0, Math.round(Number(koboStr || 0) / 100));
    return `₦${val.toLocaleString("en-NG")}`;
  };

  const presentation = getOrderPresentationState(order);
  const {
    isPaid,
    isPaymentSent,
    isPackaging,
    isReadyPickup,
    isOutForDelivery,
    isCompleted,
    isCancelled,
    isExpired,
    showBankDetails,
    canSubmitPaymentSent,
  } = presentation;

  const isPickup = order.deliveryType === "pickup";
  const orderDate = new Date(order.createdAt).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const cleanWhatsapp = formatToWhatsappNumber(whatsappNumber || phoneNumber);
  const whatsappChatUrl = getWhatsappChatUrl(
    cleanWhatsapp,
    `Hello ${businessName}, I'm checking on my order #OND-${order.orderNumber}.`
  );
  const displayCustomerPhone = order.customerPhone?.includes("•")
    ? order.customerPhone
    : formatNigerianDisplayPhone(order.customerPhone);

  const storeHref = buildFashionHref(`/s/${storeSlug}`, previewTemplate);

  const statusPill = isCompleted
    ? { label: "Completed & Delivered", cls: "bg-emerald-100 text-emerald-800" }
    : isOutForDelivery
    ? { label: "Out for Delivery", cls: "bg-neutral-950 text-white" }
    : isReadyPickup
    ? { label: "Ready for Pickup", cls: "bg-neutral-950 text-white" }
    : isPackaging
    ? { label: "Paid · Preparing Order", cls: "bg-emerald-100 text-emerald-800" }
    : isPaymentSent
    ? { label: "Payment Submitted", cls: "bg-amber-100 text-amber-800" }
    : isCancelled || isExpired
    ? { label: "Cancelled", cls: "bg-red-100 text-red-800" }
    : { label: "Awaiting Transfer", cls: "bg-amber-100 text-amber-800" };

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-neutral-950 antialiased flex flex-col justify-between">
      <div>
        <FashionHeader
          businessName={businessName}
          storeSlug={storeSlug}
          previewTemplate={previewTemplate}
          brandColor={hasCustomAccent ? theme.accentHex : undefined}
        />

        <main className="max-w-xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-4">
          <div className="flex items-center justify-between">
            <Link
              href={storeHref}
              className="text-xs font-semibold text-neutral-600 hover:text-neutral-950"
            >
              ← Back to collection
            </Link>
            <button
              type="button"
              onClick={() => refreshOrder(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-neutral-200 bg-white text-neutral-700 hover:text-neutral-950 text-[11px] font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>{isRefreshing ? "Updating..." : "Refresh status"}</span>
            </button>
          </div>

          {isVerifying && (
            <div className="rounded-xl border border-neutral-200 bg-white p-4 flex items-center gap-3 text-xs font-semibold">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>Verifying payment...</span>
            </div>
          )}

          {/* Hero Status & Bank Transfer Card */}
          <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${statusPill.cls}`}
              >
                {statusPill.label}
              </span>
              <span className="text-xs font-mono font-bold text-neutral-700">
                #OND-{order.orderNumber}
              </span>
            </div>

            <div>
              <h1 style={FASHION_EDITORIAL_FONT} className="text-xl text-neutral-950">
                {presentation.heading}
              </h1>
              <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
                {presentation.description}
              </p>
            </div>

            {showBankDetails && order.bankDetails && (
              <div className="rounded-lg bg-[#F7F4EF] p-4 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Bank</span>
                  <span className="font-semibold text-neutral-950">
                    {order.bankDetails.bankName}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-neutral-500">Account Number</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-neutral-950 select-all">
                      {order.bankDetails.accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          order.bankDetails!.accountNumber
                        );
                        showToast("Account number copied");
                      }}
                      className="px-2 py-0.5 rounded bg-white border border-neutral-300 text-[10px] font-bold text-neutral-900 cursor-pointer hover:border-neutral-950"
                    >
                      Copy
                    </button>
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Account Name</span>
                  <span className="font-semibold text-neutral-950 text-right">
                    {order.bankDetails.accountName}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-neutral-200">
                  <span className="text-neutral-700 font-semibold">Amount to Pay</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm tabular-nums text-neutral-950">
                      {formatNaira(order.totalKobo)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          String(Math.round(Number(order.totalKobo) / 100))
                        );
                        showToast("Amount copied");
                      }}
                      className="px-2 py-0.5 rounded bg-white border border-neutral-300 text-[10px] font-bold text-neutral-900 cursor-pointer hover:border-neutral-950"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </div>
            )}

            {showBankDetails && order.bankDetails && canSubmitPaymentSent && (
              <button
                type="button"
                disabled={isClaimingPayment}
                onClick={handleMarkPaymentSent}
                className="w-full h-12 rounded-lg bg-neutral-950 hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                {isClaimingPayment ? "Updating..." : "I have sent the transfer"}
              </button>
            )}

            {order.paymentRoute === "PAYSTACK" && !isPaid && !isCancelled && !isExpired && (
              <button
                type="button"
                disabled={isPaying}
                onClick={handleCompletePaystackPayment}
                className="w-full h-12 rounded-lg bg-neutral-950 hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                {isPaying ? "Connecting..." : `Pay ${formatNaira(order.totalKobo)} Online`}
              </button>
            )}

            {isPickup && isPaid && pickupAddress && (
              <div className="rounded-lg bg-[#F7F4EF] p-3.5 text-xs space-y-1">
                <div className="font-bold text-neutral-950 uppercase tracking-wider text-[11px]">
                  Pickup Location
                </div>
                <p className="text-neutral-800 font-medium">{pickupAddress}</p>
                {pickupInstructions && (
                  <p className="text-neutral-500">{pickupInstructions}</p>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-400">
              <span>Placed {orderDate}</span>
              <span>
                Updated{" "}
                {lastRefreshedAt.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          </div>

          {/* Live Order Tracking Timeline */}
          <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Live Order Tracking
                </h2>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  Code:{" "}
                  <button
                    type="button"
                    onClick={() => {
                      const code = formatTrackingCode(order.orderNumber, order.publicToken);
                      navigator.clipboard?.writeText(code);
                      showToast("Tracking code copied");
                    }}
                    className="font-mono font-bold text-neutral-950 underline cursor-pointer"
                  >
                    {formatTrackingCode(order.orderNumber, order.publicToken)}
                  </button>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const { fullUrl } = getOrderTrackingUrl(storeSlug, order.publicToken);
                  navigator.clipboard?.writeText(fullUrl);
                  showToast("Tracking link copied");
                }}
                className="text-[11px] font-bold text-neutral-950 underline cursor-pointer"
              >
                Copy tracking link
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {[
                {
                  title: "Order placed",
                  sub: orderDate,
                  active: true,
                },
                {
                  title: isPaid
                    ? "Payment confirmed"
                    : isPaymentSent
                    ? "Transfer reported · Verifying"
                    : "Awaiting payment verification",
                  sub: isPaid
                    ? "Verified by merchant"
                    : isPaymentSent
                    ? `${businessName} is confirming your transfer`
                    : "Complete transfer to proceed",
                  active: isPaid || isPaymentSent,
                },
                {
                  title: "Preparing & packaging pieces",
                  sub: isPackaging
                    ? "Currently packing your order"
                    : isReadyPickup || isOutForDelivery || isCompleted
                    ? "Packed and ready"
                    : "Begins once payment is confirmed",
                  active:
                    isPackaging || isReadyPickup || isOutForDelivery || isCompleted,
                },
                {
                  title: isPickup ? "Ready for pickup" : "Out for delivery",
                  sub: isPickup
                    ? isReadyPickup || isCompleted
                      ? `Pickup in ${city}`
                      : "Pending preparation"
                    : isOutForDelivery || isCompleted
                    ? "Dispatched with courier"
                    : "Pending dispatch",
                  active: isReadyPickup || isOutForDelivery || isCompleted,
                },
                {
                  title: "Completed & delivered",
                  sub: isCompleted ? "Delivered" : "Final handoff",
                  active: isCompleted,
                },
              ].map((step, idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <span
                    className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
                      step.active ? "bg-neutral-950" : "bg-neutral-300"
                    }`}
                  />
                  <div>
                    <p
                      className={
                        step.active
                          ? "font-semibold text-neutral-950"
                          : "text-neutral-400"
                      }
                    >
                      {step.title}
                    </p>
                    <p className="text-[11px] text-neutral-500">{step.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Items & Summary Card */}
          <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3 text-xs">
            <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Order Items
            </div>
            <div className="space-y-2">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-3">
                  <span className="text-neutral-700">
                    {item.quantity}× {item.name}
                  </span>
                  <span className="font-semibold tabular-nums text-neutral-950 shrink-0">
                    {formatNaira(item.lineTotal)}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-2.5 border-t border-neutral-100 space-y-1.5">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatNaira(order.subtotalKobo)}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>{isPickup ? "Pickup" : "Delivery"}</span>
                <span className="tabular-nums">
                  {isPickup ? "Free" : formatNaira(order.deliveryFeeKobo)}
                </span>
              </div>
              {Number(order.discountKobo || 0) > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Discount{order.promoCode ? ` (${order.promoCode})` : ""}</span>
                  <span className="tabular-nums">−{formatNaira(order.discountKobo!)}</span>
                </div>
              )}
              {Number(order.processingFeeKobo) > 0 && (
                <div className="flex justify-between text-neutral-600">
                  <span>Processing fee</span>
                  <span className="tabular-nums">
                    {formatNaira(order.processingFeeKobo)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-neutral-950 pt-1.5 border-t border-neutral-100">
                <span>Total</span>
                <span className="tabular-nums flex items-center gap-1.5">
                  {Number(order.discountKobo || 0) > 0 && (
                    <span className="text-xs font-medium text-neutral-400 line-through">
                      {formatNaira(String(Number(order.totalKobo) + Number(order.discountKobo)))}
                    </span>
                  )}
                  <span>{formatNaira(order.totalKobo)}</span>
                </span>
              </div>
            </div>

            {whatsappChatUrl !== "#" && (
              <div className="pt-2">
                <a
                  href={whatsappChatUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 rounded-lg border border-neutral-950 text-neutral-950 text-xs font-bold uppercase tracking-wider flex items-center justify-center hover:bg-neutral-50 transition-colors"
                >
                  Message {businessName} on WhatsApp
                </a>
              </div>
            )}
          </div>

          {/* Official Receipt when completed */}
          {isCompleted && (isPaid || order.paymentStatus === "PARTIALLY_REFUNDED") && (
            <div className="space-y-2.5">
              <div
                ref={receiptCardRef}
                className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
                  <div>
                    <p
                      style={FASHION_EDITORIAL_FONT}
                      className="text-sm font-bold uppercase tracking-wider text-neutral-950"
                    >
                      {businessName}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      Official Receipt · #OND-{order.orderNumber}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-neutral-950 text-white text-[10px] font-bold uppercase tracking-wider">
                    Paid
                  </span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>Billed to</span>
                  <span className="font-semibold text-neutral-950">
                    {order.customerName}
                    {displayCustomerPhone ? ` · ${displayCustomerPhone}` : ""}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-neutral-950 pt-2 border-t border-neutral-100">
                  <span>Total Paid</span>
                  <span className="tabular-nums flex items-center gap-1.5">
                    {Number(order.discountKobo || 0) > 0 && (
                      <span className="text-neutral-400 font-medium line-through">
                        {formatNaira(String(Number(order.totalKobo) + Number(order.discountKobo)))}
                      </span>
                    )}
                    <span>{formatNaira(order.totalKobo)}</span>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 print:hidden">
                <button
                  type="button"
                  disabled={isSavingReceipt}
                  onClick={async () => {
                    setIsSavingReceipt(true);
                    try {
                      await captureReceiptElementAsPng(
                        receiptCardRef.current,
                        order.orderNumber,
                        {
                          businessName: businessName || "Ondar Store",
                          storeSlug,
                          logoUrl: safeLogoSrc,
                          orderNumber: order.orderNumber,
                          placedDate: orderDate,
                          verifiedTime: orderDate,
                          customerName: order.customerName,
                          customerPhone: displayCustomerPhone,
                          paymentMethod:
                            order.paymentRoute === "BANK_TRANSFER"
                              ? "Bank Transfer"
                              : order.paymentRoute || "Paid",
                          reference: `OND-${order.orderNumber}`,
                          items: order.items.map((item) => ({
                            name: item.name,
                            quantity: item.quantity,
                            unitPriceText: formatNaira(item.priceKobo),
                            lineTotalText: formatNaira(item.lineTotal),
                          })),
                          subtotalText: formatNaira(order.subtotalKobo),
                          deliveryText: isPickup
                            ? "₦0 (Pickup)"
                            : formatNaira(order.deliveryFeeKobo),
                          feeText:
                            Number(order.processingFeeKobo) > 0
                              ? formatNaira(order.processingFeeKobo)
                              : null,
                          totalPaidText: formatNaira(order.totalKobo),
                          refundedText: null,
                        }
                      );
                    } finally {
                      setIsSavingReceipt(false);
                    }
                  }}
                  className="h-11 rounded-lg bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isSavingReceipt ? "Saving..." : "Save Receipt"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-11 rounded-lg border border-neutral-950 bg-white text-neutral-950 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / PDF</span>
                </button>
              </div>
            </div>
          )}

          {/* Verified Buyer Review when completed */}
          {isCompleted && showReviews !== false && (
            <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3 text-xs">
              {submittedReview ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-neutral-500">
                      Your Verified Review
                    </span>
                    <span className="font-bold text-neutral-950">
                      {submittedReview.rating}/5 ★
                    </span>
                  </div>
                  {submittedReview.comment && (
                    <p className="text-neutral-700">&ldquo;{submittedReview.comment}&rdquo;</p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-3">
                  <div className="font-bold uppercase tracking-wider text-neutral-500">
                    Leave a Verified Review
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= reviewRating
                              ? "text-neutral-950 fill-neutral-950"
                              : "text-neutral-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder={`How was your piece from ${businessName}?`}
                    className="w-full p-3 rounded-lg border border-neutral-300 bg-white text-xs text-neutral-950 outline-none focus:border-neutral-950 resize-none"
                  />
                  {reviewError && (
                    <p className="text-red-700 font-semibold">{reviewError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={isSubmittingReview}
                    className="h-10 px-4 rounded-lg bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingReview ? "Submitting..." : "Submit Review"}
                  </button>
                </form>
              )}
            </div>
          )}
        </main>
      </div>

      <StorefrontFloatingWhatsapp
        whatsappNumber={whatsappNumber}
        phoneNumber={phoneNumber}
        businessName={businessName}
        bottomOffsetClass="bottom-5"
      />

      <FashionFooter
        businessName={businessName}
        storeSlug={storeSlug}
        instagram={instagram}
        tiktok={tiktok}
        twitter={twitter}
        previewTemplate={previewTemplate}
        onOpenPolicy={() => setPolicyOpen(true)}
      />

      <FashionPolicyModal
        isOpen={policyOpen}
        onClose={() => setPolicyOpen(false)}
        businessName={businessName}
        city={city}
        state={state}
        returnPolicy={returnPolicy}
      />

      {toastMsg && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-neutral-900 text-white text-xs font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
