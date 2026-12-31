"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, Loader2, Printer, RefreshCw, Star } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { CartProvider } from "@/context/StorefrontCartContext";
import { StorefrontHeader } from "./StorefrontHeader";
import { StorefrontFooter } from "./StorefrontFooter";
import { StorefrontFloatingWhatsapp } from "../StorefrontFloatingWhatsapp";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { getOrderTrackingUrl } from "@/lib/urls";
import { formatTrackingCode } from "@/lib/trackingCode";
import { getOrderPresentationState } from "@/lib/orderPresentation";
import { captureReceiptElementAsPng } from "@/lib/receiptImage";
import {
  formatToWhatsappNumber,
  formatNigerianDisplayPhone,
  getWhatsappChatUrl,
} from "@/lib/phone";

export interface OrderItem {
  id: string;
  name: string;
  priceKobo: string;
  quantity: number;
  lineTotal: string;
}

export interface OrderTimelineEvent {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  actor: string;
  createdAt: string;
}

export interface OrderDetails {
  id: string;
  orderNumber: number;
  publicToken: string;
  orderStatus: string;
  paymentStatus: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  deliveryType: string;
  deliveryFeeKobo: string;
  deliveryArea: string | null;
  deliveryState: string | null;
  deliveryAddress: string | null;
  subtotalKobo: string;
  discountKobo?: string;
  promoCode?: string | null;
  processingFeeKobo: string;
  totalKobo: string;
  paymentRoute: string | null;
  holdExpiresAt: string | null;
  createdAt: string;
  items: OrderItem[];
  events?: OrderTimelineEvent[];
  bankDetails?: {
    bankName: string;
    accountNumber: string;
    accountName: string;
  } | null;
}

interface StorefrontOrderClientProps {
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
}

export function StorefrontOrderClient(props: StorefrontOrderClientProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <OrderContent {...props} />
    </CartProvider>
  );
}

function OrderContent({
  businessName,
  storeSlug,
  city = "Lagos",
  state = "Nigeria",
  tagline,
  whatsappNumber,
  phoneNumber,
  instagram,
  tiktok,
  twitter,
  returnPolicy,
  pickupAddress,
  pickupInstructions,
  logoUrl,
  brandColor,
  initialOrder,
  referenceFromUrl,
  showReviews = true,
  initialReview = null,
}: StorefrontOrderClientProps) {
  const theme = resolveStorefrontAccent(brandColor);
  const [order, setOrder] = useState<OrderDetails>(initialOrder);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [isClaimingPayment, setIsClaimingPayment] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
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
        setOrder((prev) => ({
          ...prev,
          orderStatus: "PAYMENT_SENT",
        }));
        showToast("Payment marked sent");
        await refreshOrder(false);
      } else {
        showToast("Unable to update payment status");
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
        showToast(data.error || "Failed to initialize payment");
        setIsPaying(false);
      }
    } catch {
      showToast("Payment initialization error");
      setIsPaying(false);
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
  const whatsappReceiptUrl = getWhatsappChatUrl(
    cleanWhatsapp,
    `Hi ${businessName}, I just transferred ${formatNaira(order.totalKobo)} for Order #OND-${order.orderNumber}. Attaching my receipt below.`
  );

  const displayCustomerPhone = order.customerPhone?.includes("•") || order.customerPhone?.includes("*")
    ? order.customerPhone
    : formatNigerianDisplayPhone(order.customerPhone);

  const isTransferStage = Boolean(showBankDetails && canSubmitPaymentSent);

  return (
    <div className="min-h-screen bg-white flex flex-col justify-between text-neutral-950 antialiased">
      <div>
        <StorefrontHeader
          businessName={businessName}
          storeSlug={storeSlug}
          city={city}
          state={state}
          subtitle={tagline}
          logoUrl={logoUrl}
          brandColor={brandColor}
        />

        <main className="max-w-md mx-auto px-4 pt-6 pb-12 space-y-5">
          {/* Status Pill + Live Refresh */}
          <div className="flex items-center justify-between gap-2">
            {isCompleted ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <span>✓ Completed &amp; delivered</span>
              </div>
            ) : isOutForDelivery ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold">
                <span>Out for delivery</span>
              </div>
            ) : isReadyPickup ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                <span>Ready for pickup</span>
              </div>
            ) : isPackaging ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <span>✓ Paid · Preparing order</span>
              </div>
            ) : isPaymentSent ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <span>✓ Payment marked sent</span>
              </div>
            ) : isCancelled || isExpired ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                <span>Order cancelled</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                <span>⏱ Awaiting payment</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => refreshOrder(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-600 text-[11px] font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>{isRefreshing ? "Updating..." : "Refresh"}</span>
            </button>
          </div>

          {isVerifying && (
            <div className="rounded-2xl border border-neutral-200 bg-[#FAF9F6] p-3.5 flex items-center gap-2.5 text-xs font-semibold text-neutral-800">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>Verifying your payment...</span>
            </div>
          )}

          {/* Heading */}
          <div>
            <h1 className="text-xl font-bold text-neutral-950">
              {isTransferStage
                ? `Transfer ${formatNaira(order.totalKobo)}`
                : `Order #OND-${order.orderNumber}`}
            </h1>
            <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
              {isTransferStage
                ? `Order #OND-${order.orderNumber} · Money goes directly to the seller's bank account.`
                : `${presentation.heading}. ${presentation.description}`}
            </p>

            {(isCancelled || isExpired) && (
              <div className="pt-3 flex flex-wrap gap-2">
                <Link
                  href={`/s/${storeSlug}`}
                  style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                  className="inline-flex items-center justify-center h-10 px-4 rounded-xl text-xs font-bold"
                >
                  Order again
                </Link>
                <a
                  href={whatsappChatUrl !== "#" ? whatsappChatUrl : `/s/${storeSlug}`}
                  target={whatsappChatUrl !== "#" ? "_blank" : undefined}
                  rel={whatsappChatUrl !== "#" ? "noopener noreferrer" : undefined}
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-bold"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>Chat with seller</span>
                </a>
              </div>
            )}
          </div>

          {/* Clean Bank Account Card (when awaiting payment) */}
          {showBankDetails && order.bankDetails && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-neutral-200 bg-[#FAF9F6] p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-neutral-500">Bank</div>
                    <div className="text-sm font-bold text-neutral-900">
                      {order.bankDetails.bankName}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-neutral-500">
                    #OND-{order.orderNumber}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-neutral-200/70">
                  <div>
                    <div className="text-xs text-neutral-500">Account number</div>
                    <div className="text-lg font-extrabold tracking-wider text-neutral-950 tabular-nums select-all">
                      {order.bankDetails.accountNumber}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(order.bankDetails!.accountNumber);
                      showToast(`Copied ${order.bankDetails!.accountNumber}`);
                    }}
                    className="h-11 px-4 rounded-xl bg-white border border-neutral-300 hover:bg-neutral-50 text-xs font-bold text-neutral-900 cursor-pointer"
                  >
                    Copy
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-neutral-200/70">
                  <div>
                    <div className="text-xs text-neutral-500">Account name</div>
                    <div className="text-sm font-bold text-neutral-900">
                      {order.bankDetails.accountName}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-neutral-500">Amount</div>
                    <div className="text-sm font-extrabold text-neutral-950 tabular-nums">
                      {formatNaira(order.totalKobo)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {canSubmitPaymentSent && (
                  <button
                    type="button"
                    onClick={handleMarkPaymentSent}
                    disabled={isClaimingPayment}
                    style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                    className="w-full h-13 py-3.5 rounded-2xl text-sm font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isClaimingPayment ? "Updating..." : "I have sent the payment"}
                  </button>
                )}

                {order.paymentRoute === "PAYSTACK" && !isPaid && (
                  <button
                    type="button"
                    onClick={handleCompletePaystackPayment}
                    disabled={isPaying}
                    style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                    className="w-full h-12 rounded-2xl text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {isPaying ? "Connecting..." : `Pay ${formatNaira(order.totalKobo)} with Paystack`}
                  </button>
                )}

                {whatsappReceiptUrl !== "#" && (
                  <a
                    href={whatsappReceiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold flex items-center justify-center"
                  >
                    Send receipt on WhatsApp
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Clean Status Stepper */}
          <div className="rounded-2xl border border-neutral-200 p-4 space-y-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">
                ✓
              </span>
              <div>
                <span className="font-semibold text-neutral-900 block">
                  Order placed &amp; stock reserved
                </span>
                <span className="text-[11px] text-neutral-500">{orderDate}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center font-bold shrink-0 ${
                  isPaid
                    ? "bg-emerald-600 text-white"
                    : isPaymentSent
                    ? "bg-amber-500 text-white"
                    : "border border-neutral-300 text-neutral-400"
                }`}
              >
                {isPaid ? "✓" : "2"}
              </span>
              <span
                className={
                  isPaid || isPaymentSent
                    ? "font-semibold text-neutral-900"
                    : "text-neutral-400"
                }
              >
                {isPaid
                  ? "Payment confirmed by seller"
                  : isPaymentSent
                  ? "Awaiting seller payment confirmation"
                  : "Payment confirmation"}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center font-bold shrink-0 ${
                  isCompleted
                    ? "bg-emerald-600 text-white"
                    : isPackaging || isReadyPickup || isOutForDelivery
                    ? "bg-amber-500 text-white"
                    : "border border-neutral-300 text-neutral-400"
                }`}
              >
                {isCompleted ? "✓" : "3"}
              </span>
              <span
                className={
                  isPackaging || isReadyPickup || isOutForDelivery || isCompleted
                    ? "font-semibold text-neutral-900"
                    : "text-neutral-400"
                }
              >
                {isCompleted
                  ? isPickup
                    ? "Picked up & completed"
                    : "Delivered & completed"
                  : isOutForDelivery
                  ? "Out for delivery"
                  : isReadyPickup
                  ? "Ready for store pickup"
                  : isPackaging
                  ? "Preparing your items"
                  : "Dispatched / Ready for pickup"}
              </span>
            </div>
          </div>

          {/* Official Store Receipt (Available after completion & payment) */}
          {isCompleted && (isPaid || order.paymentStatus === "PARTIALLY_REFUNDED") && (
            <div className="space-y-2.5">
              <div
                ref={receiptCardRef}
                className="bg-white rounded-2xl overflow-hidden border border-neutral-200 p-4 space-y-3.5 print:border-neutral-300"
              >
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-dashed border-neutral-200">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-neutral-950 truncate">
                      {businessName}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      Official Store Receipt · {storeSlug}.ondar.ng
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold uppercase shrink-0">
                    Paid
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 bg-[#FAF9F6] rounded-xl p-3 text-xs">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-neutral-400">
                      Receipt No.
                    </p>
                    <p className="font-bold text-neutral-950 mt-0.5">
                      #OND-{order.orderNumber}
                    </p>
                    <p className="text-[11px] text-neutral-500 mt-0.5">{orderDate}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-neutral-400">
                      Billed To
                    </p>
                    <p className="font-bold text-neutral-950 mt-0.5 truncate">
                      {order.customerName}
                    </p>
                    {displayCustomerPhone && (
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        {displayCustomerPhone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between items-start gap-3">
                      <span className="text-neutral-800">
                        {item.quantity}× {item.name}
                      </span>
                      <span className="font-bold text-neutral-950 tabular-nums shrink-0">
                        {formatNaira(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2.5 border-t border-neutral-100 flex justify-between text-sm font-bold text-neutral-950">
                  <span>Total Paid</span>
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
                  style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                  className="h-11 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isSavingReceipt ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{isSavingReceipt ? "Saving..." : "Save Receipt Image"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-11 bg-white hover:bg-neutral-50 text-neutral-800 border border-neutral-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-neutral-600" />
                  <span>Print / PDF</span>
                </button>
              </div>
            </div>
          )}

          {/* Verified Buyer Review (Only when completed) */}
          {isCompleted && showReviews !== false && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-3">
              {submittedReview ? (
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-neutral-900">Your Verified Review</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold">
                      {submittedReview.rating}/5 ★
                    </span>
                  </div>
                  {submittedReview.comment && (
                    <p className="text-neutral-700 leading-relaxed">
                      &ldquo;{submittedReview.comment}&rdquo;
                    </p>
                  )}
                  {submittedReview.merchantReply && (
                    <div className="mt-2 p-3 rounded-xl bg-[#FAF9F6] border border-neutral-200/70">
                      <p className="text-[10px] font-bold text-neutral-500 uppercase">
                        Reply from {businessName}
                      </p>
                      <p className="text-neutral-800 mt-0.5">{submittedReview.merchantReply}</p>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900">Rate your order</h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Share your experience with {businessName}.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className="p-1 cursor-pointer"
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          className={`w-6 h-6 ${
                            star <= reviewRating
                              ? "text-amber-400 fill-amber-400"
                              : "text-neutral-200"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Optional: How was the item quality and delivery?"
                    maxLength={500}
                    className="w-full p-3 rounded-xl border border-neutral-300 bg-white text-xs text-neutral-950 focus:outline-none focus:border-neutral-900 resize-none"
                  />
                  {reviewError && (
                    <p className="text-xs text-red-600 font-semibold">{reviewError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={isSubmittingReview}
                    style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                    className="w-full h-11 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingReview && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Submit Verified Review</span>
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Masked Public Tracking & Order Summary */}
          <div className="rounded-2xl bg-[#FAF9F6] border border-neutral-200/80 p-4 space-y-2.5 text-xs text-neutral-600">
            <div>
              <div className="font-semibold text-neutral-900">
                Buyer details (masked on public link)
              </div>
              <div className="mt-0.5">
                {order.customerName}
                {displayCustomerPhone ? ` · ${displayCustomerPhone}` : ""} ·{" "}
                {isPickup
                  ? `${city} Pickup`
                  : order.deliveryArea
                  ? `${order.deliveryArea}${order.deliveryState ? `, ${order.deliveryState}` : ""}`
                  : "Delivery"}
              </div>
              {isPickup && isPaid && pickupAddress && (
                <div className="mt-2 pt-2 border-t border-neutral-200/70 text-neutral-800">
                  <strong>Pickup address:</strong> {pickupAddress}
                  {pickupInstructions ? ` (${pickupInstructions})` : ""}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-neutral-200/70 space-y-1">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between text-neutral-700">
                  <span className="truncate pr-2">
                    {item.quantity}× {item.name}
                  </span>
                  <span className="tabular-nums font-medium shrink-0">
                    {formatNaira(item.lineTotal)}
                  </span>
                </div>
              ))}
              {Number(order.discountKobo || 0) > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Discount{order.promoCode ? ` (${order.promoCode})` : ""}</span>
                  <span className="tabular-nums">−{formatNaira(order.discountKobo!)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-neutral-950 pt-1">
                <span>{isPaid ? "Total paid" : "Total"}</span>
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
          </div>

          {/* Primary Tracking & Store Actions */}
          <div className="space-y-2.5">
            <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  Tracking Code
                </p>
                <p className="text-sm font-mono font-extrabold tracking-wider text-neutral-950 select-all">
                  {formatTrackingCode(order.orderNumber, order.publicToken)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    formatTrackingCode(order.orderNumber, order.publicToken)
                  );
                  showToast("Tracking code copied!");
                }}
                className="px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-bold text-neutral-800 hover:bg-neutral-50 cursor-pointer"
              >
                Copy code
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const { fullUrl } = getOrderTrackingUrl(storeSlug, order.publicToken);
                navigator.clipboard?.writeText(fullUrl);
                showToast("Tracking link copied!");
              }}
              style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
              className="w-full h-11 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Copy order tracking link
            </button>

            <Link
              href={`/s/${storeSlug}`}
              className="w-full h-11 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-bold text-neutral-800 flex items-center justify-center"
            >
              Back to {businessName}
            </Link>
          </div>
        </main>
      </div>

      {!isTransferStage && (
        <StorefrontFloatingWhatsapp
          whatsappNumber={whatsappNumber}
          phoneNumber={phoneNumber}
          businessName={businessName}
          bottomOffsetClass="bottom-5"
        />
      )}

      {toastMsg && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-neutral-900 text-white text-xs font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}

      <StorefrontFooter
        businessName={businessName}
        storeSlug={storeSlug}
        city={city}
        state={state}
        instagram={instagram}
        tiktok={tiktok}
        twitter={twitter}
        returnPolicy={returnPolicy}
      />
    </div>
  );
}
