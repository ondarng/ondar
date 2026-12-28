"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { handleProductImageError } from "@/lib/productImageUrl";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Info,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  User,
} from "lucide-react";
import { StorefrontHeader } from "./StorefrontHeader";
import { StorefrontFooter } from "./StorefrontFooter";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { CONFIG } from "@/lib/config";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { ShippingStateRate } from "@/lib/shipping";
import { ChooseDeliveryAreaModal, DeliveryAreaOption } from "./ChooseDeliveryAreaModal";
import { InteractivePickupMap } from "./InteractivePickupMap";
import { getAllStateNames } from "@/lib/nigeriaData";
import { getOrderTrackingUrl } from "@/lib/urls";
import {
  formatToWhatsappNumber,
  formatNigerianDisplayPhone,
  formatNigerianInputSubscriber,
  validateAndNormalizeCustomerPhone,
  getWhatsappChatUrl,
} from "@/lib/phone";
import { computePaystackProcessingFeeKobo } from "@/lib/fees";

export interface CustomCheckoutItem {
  productId: string;
  name: string;
  priceKobo: number;
  priceNaira: number;
  quantity: number;
  imageUrl?: string;
  slug?: string;
}

export interface CustomCheckoutData {
  token: string;
  note: string | null;
  status: "ACTIVE" | "EXPIRED" | "USED" | "NOT_FOUND";
  expiresAt: string;
  totalKobo: string;
  items: CustomCheckoutItem[];
}

export interface DirectCheckoutItem {
  productId: string;
  variantId?: string;
  name: string;
  priceKobo: number;
  priceNaira: number;
  quantity: number;
  imageUrl?: string;
  slug?: string;
  variantTitle?: string;
}

interface StorefrontCheckoutProps {
  businessName: string;
  storeSlug: string;
  logoUrl?: string | null;
  brandColor?: string | null;
  city?: string;
  state?: string;
  tagline?: string | null;
  pickupAddress?: string | null;
  whatsappNumber?: string;
  phoneNumber?: string;
  instagram?: string | null;
  tiktok?: string | null;
  twitter?: string | null;
  returnPolicy?: string | null;
  deliveryEnabled?: boolean;
  pickupEnabled?: boolean;
  shippingRates?: ShippingStateRate[];
  initialBankDetails?: {
    bankName: string;
    accountNumber: string;
    accountName: string;
  } | null;
  hasPaystack?: boolean;
  feeBearer?: "MERCHANT" | "CUSTOMER";
  customCheckout?: CustomCheckoutData | null;
  directItem?: DirectCheckoutItem | null;
}

export function StorefrontCheckoutClient(props: StorefrontCheckoutProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <CheckoutContent {...props} />
    </CartProvider>
  );
}

const LAGOS_AREAS = [
  { name: "Victoria Island", standardFee: 2000, expressFee: 3500 },
  { name: "Lekki Phase 1", standardFee: 2000, expressFee: 3500 },
  { name: "Ikoyi", standardFee: 2000, expressFee: 3500 },
  { name: "Ikeja", standardFee: 2500, expressFee: 4000 },
  { name: "Yaba", standardFee: 2000, expressFee: 3500 },
  { name: "Surulere", standardFee: 2500, expressFee: 4000 },
  { name: "Maryland", standardFee: 2500, expressFee: 4000 },
  { name: "Gbagada", standardFee: 2500, expressFee: 4000 },
  { name: "Magodo", standardFee: 3000, expressFee: 4500 },
  { name: "Ajah", standardFee: 3000, expressFee: 4500 },
];

function CheckoutContent({
  businessName,
  storeSlug,
  logoUrl,
  brandColor,
  city = "Lagos",
  state = "Lagos",
  tagline,
  pickupAddress,
  whatsappNumber,
  phoneNumber,
  instagram,
  tiktok,
  twitter,
  returnPolicy,
  deliveryEnabled = true,
  pickupEnabled = false,
  shippingRates = [],
  initialBankDetails,
  hasPaystack = false,
  feeBearer = "MERCHANT",
  customCheckout,
  directItem,
}: StorefrontCheckoutProps) {
  const router = useRouter();
  const {
    items: cartItems,
    totalCount: cartTotalCount,
    subtotalNaira: cartSubtotalNaira,
    clearCart,
    isLoaded,
    addItem,
    removeItem,
    updateQuantity,
  } = useCart();

  const isCustomDeal = Boolean(customCheckout?.status === "ACTIVE" && customCheckout.items.length > 0);

  // Order submission & payment states (declared early so cart seeding respects placed orders)
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<number | null>(null);
  const [createdOrderDate, setCreatedOrderDate] = useState("");
  const [publicToken, setPublicToken] = useState("");
  const [senderName, setSenderName] = useState("");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    label: string;
    discountKobo: number;
    freeShipping?: boolean;
    isAutomatic?: boolean;
  } | null>(null);
  const [promoAutoChecked, setPromoAutoChecked] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [isValidatingPromo, setIsValidatingPromo] = useState(false);
  const [placedOrderSnapshot, setPlacedOrderSnapshot] = useState<{
    items: Array<{
      id: string;
      productId: string;
      variantId?: string;
      productName: string;
      productSlug: string;
      imageUrl: string;
      priceKobo: number;
      variantTitle?: string;
      quantity: number;
      availableStock: number;
    }>;
    subtotalKobo: number;
    discountKobo: number;
    deliveryFeeKobo: number;
    processingFeeKobo: number;
    totalKobo: number;
  } | null>(null);

  // If a direct product buy was requested and cart is empty (and no order placed yet), seed it into the cart
  useEffect(() => {
    if (directItem && isLoaded && cartItems.length === 0 && !createdOrderId && !placedOrderSnapshot) {
      addItem(
        {
          id: directItem.variantId ? `${directItem.productId}-${directItem.variantId}` : directItem.productId,
          productId: directItem.productId,
          variantId: directItem.variantId,
          productName: directItem.name,
          productSlug: directItem.slug || "product",
          imageUrl: directItem.imageUrl || "/sample-product.png",
          priceKobo: directItem.priceKobo,
          variantTitle: directItem.variantTitle,
          availableStock: 99,
        },
        directItem.quantity
      );
    }
  }, [directItem, isLoaded, cartItems.length, createdOrderId, placedOrderSnapshot, addItem]);

  const items = useMemo(() => {
    if (placedOrderSnapshot) {
      return placedOrderSnapshot.items;
    }
    if (isCustomDeal && customCheckout?.items) {
      return customCheckout.items.map((it, idx) => ({
        id: `${it.productId}-${idx}`,
        productId: it.productId,
        variantId: undefined as string | undefined,
        productName: it.name,
        productSlug: it.slug || "product",
        imageUrl: it.imageUrl || "/sample-product.png",
        priceKobo: Math.max(0, Number(it.priceKobo || 0)),
        variantTitle: "Negotiated Deal",
        quantity: Math.max(1, Number(it.quantity || 1)),
        availableStock: Math.max(1, Number(it.quantity || 1)),
      }));
    }
    if (directItem) {
      return [
        {
          id: directItem.variantId ? `${directItem.productId}-${directItem.variantId}` : directItem.productId,
          productId: directItem.productId,
          variantId: directItem.variantId,
          productName: directItem.name,
          productSlug: directItem.slug || "product",
          imageUrl: directItem.imageUrl || "/sample-product.png",
          priceKobo: Math.max(0, Number(directItem.priceKobo || 0)),
          variantTitle: directItem.variantTitle || "Standard",
          quantity: Math.max(1, Number(directItem.quantity || 1)),
          availableStock: 99,
        },
      ];
    }
    if (cartItems.length > 0) {
      return cartItems.map((it) => ({
        ...it,
        variantId:
          it.variantId ||
          (it.id !== it.productId && it.id.startsWith(`${it.productId}-`)
            ? it.id.slice(it.productId.length + 1)
            : undefined),
        priceKobo: Math.max(0, Number(it.priceKobo || 0)),
        quantity: Math.max(1, Number(it.quantity || 1)),
      }));
    }
    return [];
  }, [placedOrderSnapshot, isCustomDeal, customCheckout, cartItems, directItem]);

  const isBagEmpty = isLoaded && !isCustomDeal && items.length === 0;

  const totalCount = useMemo(() => items.reduce((acc, it) => acc + it.quantity, 0), [items]);

  const hasRealRates = shippingRates && shippingRates.length > 0;
  const isPickupAvailable = Boolean(pickupEnabled && pickupAddress && pickupAddress.trim());
  const isDeliveryAvailable = hasRealRates || deliveryEnabled || !isPickupAvailable;

  // Wizard Step: 1 = Delivery details & Customer details (Screen C02), 3 = Review ("One last look"), 4 = Ready to Pay
  const [currentStep, setCurrentStep] = useState<1 | 3 | 4>(1);

  // Customer Details
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [showEmailField, setShowEmailField] = useState(false);
  const [orderNote, setOrderNote] = useState("");
  const [detailsError, setDetailsError] = useState("");

  // Delivery & Pickup Details
  const [deliveryType, setDeliveryType] = useState<"delivery" | "pickup">(
    !isDeliveryAvailable && isPickupAvailable ? "pickup" : "delivery"
  );
  const [selectedState, setSelectedState] = useState(
    hasRealRates && shippingRates[0] ? shippingRates[0].state : state || "Lagos"
  );
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const [isAreaModalOpen, setIsAreaModalOpen] = useState(false);

  // Payment initialization & feedback states
  const [isInitializingPayment, setIsInitializingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [copiedToast, setCopiedToast] = useState(false);

  // Payment method & Bank Transfer state
  const [activePaymentMethod, setActivePaymentMethod] = useState<"paystack" | "bank_transfer">(
    hasPaystack ? "paystack" : "bank_transfer"
  );
  const [bankDetails, setBankDetails] = useState(initialBankDetails);
  const [isPaymentSent, setIsPaymentSent] = useState(false);
  const [isClaimingPayment, setIsClaimingPayment] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // 6-hour stock hold countdown (360 minutes)
  const [secondsRemaining, setSecondsRemaining] = useState(360 * 60);

  useEffect(() => {
    if (currentStep !== 4) return;
    const interval = setInterval(() => {
      setSecondsRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [currentStep]);

  const countdownFormatted = useMemo(() => {
    const hours = Math.floor(secondsRemaining / 3600);
    const mins = Math.floor((secondsRemaining % 3600) / 60);
    const secs = secondsRemaining % 60;
    if (hours > 0) {
      return `${hours}h ${mins < 10 ? "0" : ""}${mins}m`;
    }
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  }, [secondsRemaining]);

  const copyToClipboard = (text: string, fieldKey: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldKey);
      setTimeout(() => setCopiedField(null), 2500);
    }
  };

  const handleMarkPaymentSent = async () => {
    if (!createdOrderId) {
      setPaymentError("Order session expired. Please refresh.");
      return;
    }
    setIsClaimingPayment(true);
    setPaymentError(null);
    try {
      const res = await fetch(`/api/orders/${createdOrderId}/payment-sent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicToken,
          senderName: senderName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setIsPaymentSent(true);
        // Lock hold for CONFIG.HOLD_HOURS
        setSecondsRemaining(CONFIG.HOLD_HOURS * 3600);

        // Open merchant WhatsApp so customer can attach & send transfer proof screenshot directly
        if (cleanWhatsapp && typeof window !== "undefined") {
          const proofText = [
            `Hi ${businessName}, I just transferred ₦${totalFormatted} for Order #OND-${createdOrderNumber || 1048}.`,
            senderName.trim() ? `Sender Account Name: ${senderName.trim()}` : "",
            `Attaching my transfer receipt screenshot below 👇`,
          ]
            .filter(Boolean)
            .join("\n");
          window.open(
            `https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(proofText)}`,
            "_blank",
            "noopener,noreferrer"
          );
        }
      } else {
        setPaymentError(data.error || "Failed to update payment status.");
      }
    } catch {
      setPaymentError("Network error reporting payment.");
    } finally {
      setIsClaimingPayment(false);
    }
  };

  const availableStates = useMemo(() => {
    if (hasRealRates) {
      const configured = Array.from(new Set(shippingRates.map((s) => s.state)));
      if (configured.length > 0) return configured;
    }
    return [state || "Lagos"];
  }, [hasRealRates, shippingRates, state]);

  const deliveryAreaOptions: DeliveryAreaOption[] = useMemo(() => {
    if (hasRealRates) {
      const stateObj = shippingRates.find(
        (s) => s.state.toLowerCase() === selectedState.toLowerCase()
      );
      if (stateObj) {
        const list: DeliveryAreaOption[] = [];

        // Exact merchant configured delivery zones
        stateObj.overrides.forEach((o) => {
          list.push({
            name: o.area,
            deliveryName: o.deliveryName,
            feeKobo: o.feeKobo,
            feeNaira: o.feeNaira,
            isFree: o.isFree,
            estimatedDelivery: o.estimatedDelivery,
            isFallback: false,
          });
        });

        // General statewide fallback rate if configured
        if (stateObj.feeKobo > 0 || stateObj.isFree || list.length === 0) {
          list.push({
            name: `Other areas in ${stateObj.state}`,
            deliveryName: stateObj.deliveryName,
            feeKobo: stateObj.feeKobo,
            feeNaira: stateObj.feeNaira,
            isFree: stateObj.isFree,
            estimatedDelivery: stateObj.estimatedDelivery,
            isFallback: true,
          });
        }

        return list;
      }

      // If the merchant has configured shipping rates but NOT for this state,
      // return empty so the customer gets the uncovered notice.
      return [];
    }

    // Default fallback based on merchant's actual business city and state
    const localCity = city || "Local";
    const localState = state || "Lagos";
    return [
      {
        name: `${localCity} & Environs`,
        deliveryName: "Ask the seller about delivery",
        feeKobo: 0,
        feeNaira: 0,
        isFree: false,
        estimatedDelivery: "Ask the seller",
        isFallback: false,
      },
      {
        name: `Other areas in ${localState}`,
        deliveryName: "Ask the seller about delivery",
        feeKobo: 0,
        feeNaira: 0,
        isFree: false,
        estimatedDelivery: "Ask the seller",
        isFallback: true,
      },
    ];
  }, [hasRealRates, shippingRates, selectedState, city, state]);

  // Auto-select first area if none selected
  useEffect(() => {
    if (!selectedArea && deliveryAreaOptions.length > 0) {
      setSelectedArea(deliveryAreaOptions[0].name);
    }
  }, [deliveryAreaOptions, selectedArea]);

  const currentSelectedAreaObj = useMemo(() => {
    if (!selectedArea) return null;
    return (
      deliveryAreaOptions.find(
        (a) => a.name.toLowerCase() === selectedArea.toLowerCase()
      ) || null
    );
  }, [deliveryAreaOptions, selectedArea]);

  const [streetAddress, setStreetAddress] = useState("");
  const theme = resolveStorefrontAccent(brandColor);
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [showNoteOrPromo, setShowNoteOrPromo] = useState(false);
  const [showOrderSummary, setShowOrderSummary] = useState(false);
  const [shippingOption, setShippingOption] = useState<"standard" | "express">("standard");
  const [deliveryError, setDeliveryError] = useState("");

  // Returning-buyer autofill from localStorage for instant repeat checkouts
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem("ondar_buyer_profile_v1");
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (parsed.fullName && !fullName) setFullName(String(parsed.fullName));
      if (parsed.phone && !phone) setPhone(formatNigerianInputSubscriber(String(parsed.phone)));
      if (parsed.email && !email) {
        setEmail(String(parsed.email));
        setShowEmailField(true);
      }
      if (parsed.streetAddress && !streetAddress) setStreetAddress(String(parsed.streetAddress));
      if (parsed.selectedState && (!hasRealRates || shippingRates.some((s) => s.state.toLowerCase() === String(parsed.selectedState).toLowerCase()))) {
        setSelectedState(String(parsed.selectedState));
      }
      if (parsed.selectedArea) setSelectedArea(String(parsed.selectedArea));
    } catch {
      // ignore storage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || currentStep === 1) return;
    try {
      localStorage.setItem(
        "ondar_buyer_profile_v1",
        JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          selectedState,
          selectedArea,
          streetAddress: streetAddress.trim(),
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [currentStep, fullName, phone, email, selectedState, selectedArea, streetAddress]);

  // Delivery Pricing
  const rawDeliveryFeeKobo = useMemo(() => {
    if (placedOrderSnapshot) return placedOrderSnapshot.deliveryFeeKobo;
    if (deliveryType === "pickup") return 0;
    if (!selectedArea || !currentSelectedAreaObj) return 0;
    return currentSelectedAreaObj.isFree ? 0 : currentSelectedAreaObj.feeKobo;
  }, [placedOrderSnapshot, deliveryType, selectedArea, currentSelectedAreaObj]);

  const deliveryFeeKobo =
    !placedOrderSnapshot && appliedPromo?.freeShipping ? 0 : rawDeliveryFeeKobo;

  const subtotalKobo = useMemo(() => {
    if (placedOrderSnapshot) return placedOrderSnapshot.subtotalKobo;
    return items.reduce((acc, it) => acc + Math.max(0, Number(it.priceKobo || 0)) * (Number(it.quantity) || 1), 0);
  }, [placedOrderSnapshot, items]);
  const subtotalNaira = (subtotalKobo / 100).toLocaleString("en-NG");

  const discountKobo = useMemo(() => {
    if (placedOrderSnapshot) return placedOrderSnapshot.discountKobo;
    if (!appliedPromo) return 0;
    return Math.min(subtotalKobo, appliedPromo.discountKobo);
  }, [placedOrderSnapshot, appliedPromo, subtotalKobo]);
  const discountedSubtotalKobo = Math.max(0, subtotalKobo - discountKobo);
  const discountFormatted = (discountKobo / 100).toLocaleString("en-NG");

  const validateAndApplyPromo = async (
    codeToApply: string,
    opts: { silent?: boolean; isAutomatic?: boolean } = {}
  ) => {
    const clean = codeToApply.trim().toUpperCase();
    if (!clean) {
      if (!opts.silent) setPromoError("Enter a promo code first.");
      return;
    }
    setIsValidatingPromo(true);
    if (!opts.silent) setPromoError(null);
    try {
      const res = await fetch("/api/promos/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeSlug,
          code: clean,
          subtotalKobo,
          deliveryFeeKobo: rawDeliveryFeeKobo,
          customerPhone: phone,
          customerEmail: email,
          items: items.map((it) => ({
            productId: it.productId,
            lineTotalKobo: Math.max(0, Number(it.priceKobo || 0)) * (Number(it.quantity) || 1),
          })),
        }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setAppliedPromo({
          code: data.code,
          label: data.label,
          discountKobo: Number(data.discountKobo || 0),
          freeShipping: Boolean(data.freeShipping),
          isAutomatic: opts.isAutomatic,
        });
        setPromoInput("");
        try {
          sessionStorage.setItem(`ondar_promo_${storeSlug.toLowerCase().trim()}`, data.code);
        } catch {
          // Ignore
        }
      } else if (!opts.silent) {
        setPromoError(data.error || "Invalid promo code.");
      }
    } catch {
      if (!opts.silent) setPromoError("Could not verify promo code.");
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const handleApplyPromo = () => validateAndApplyPromo(promoInput, { silent: false });

  // Auto-apply ?promo=CODE from URL / sessionStorage or active automatic flash sale
  useEffect(() => {
    if (promoAutoChecked || isCustomDeal || placedOrderSnapshot || subtotalKobo <= 0 || appliedPromo) {
      return;
    }
    setPromoAutoChecked(true);
    const cleanSlug = storeSlug.toLowerCase().trim();
    let candidateCode = "";
    try {
      const qs = new URLSearchParams(window.location.search);
      const urlPromo = qs.get("promo");
      if (urlPromo && urlPromo.trim()) {
        candidateCode = urlPromo.trim().toUpperCase();
        sessionStorage.setItem(`ondar_promo_${cleanSlug}`, candidateCode);
      } else {
        candidateCode = sessionStorage.getItem(`ondar_promo_${cleanSlug}`) || "";
      }
    } catch {
      // Ignore
    }

    if (candidateCode) {
      validateAndApplyPromo(candidateCode, { silent: true });
      return;
    }

    fetch(`/api/promos/active?storeSlug=${encodeURIComponent(cleanSlug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.promo?.isAutomatic && json.promo.code) {
          validateAndApplyPromo(json.promo.code, { silent: true, isAutomatic: true });
        }
      })
      .catch(() => {});
  }, [promoAutoChecked, isCustomDeal, placedOrderSnapshot, subtotalKobo, appliedPromo, storeSlug]);

  // Re-evaluate applied promo when delivery area/method changes
  useEffect(() => {
    if (appliedPromo?.code && !placedOrderSnapshot && !isCustomDeal && subtotalKobo > 0) {
      validateAndApplyPromo(appliedPromo.code, {
        silent: true,
        isAutomatic: appliedPromo.isAutomatic,
      });
    }
  }, [rawDeliveryFeeKobo, deliveryType]);

  // Paystack processing fee gross-up if customer pays (PAY-04 / 4.5)
  // Only applies when paying with Paystack and vendor chose "CUSTOMER"
  const processingFeeKobo = useMemo(() => {
    if (placedOrderSnapshot) return placedOrderSnapshot.processingFeeKobo;
    if (activePaymentMethod !== "paystack" || feeBearer !== "CUSTOMER") {
      return 0;
    }
    return Number(computePaystackProcessingFeeKobo(discountedSubtotalKobo + deliveryFeeKobo));
  }, [placedOrderSnapshot, activePaymentMethod, feeBearer, discountedSubtotalKobo, deliveryFeeKobo]);

  const totalKobo = placedOrderSnapshot
    ? placedOrderSnapshot.totalKobo
    : discountedSubtotalKobo + deliveryFeeKobo + processingFeeKobo;
  const processingFeeFormatted = (processingFeeKobo / 100).toLocaleString("en-NG");
  const deliveryFeeFormatted = (deliveryFeeKobo / 100).toLocaleString("en-NG");
  const totalFormatted = (totalKobo / 100).toLocaleString("en-NG");

  // Phone normalization
  const formattedPhonePreview = useMemo(() => {
    const trimmed = phone.trim();
    if (!trimmed) return "+234 803 456 7812";
    if (trimmed.startsWith("+")) {
      return formatNigerianDisplayPhone(trimmed);
    }
    const sub = trimmed.replace(/[^0-9]/g, "").replace(/^0+/, "");
    if (!sub) return "+234 803 456 7812";
    const part1 = sub.slice(0, 3);
    const part2 = sub.slice(3, 6);
    const part3 = sub.slice(6, 10);
    const rest = sub.slice(10);
    return `+234 ${part1}${part2 ? ` ${part2}` : ""}${part3 ? ` ${part3}` : ""}${rest}`;
  }, [phone]);

  // Proceed from Step 1 (C02) to Step 3 Review
  const handleProceedToReview = () => {
    setDetailsError("");
    setDeliveryError("");

    if (items.length === 0) {
      setDetailsError("Your bag is empty. Please add items to your bag before checking out.");
      return;
    }

    if (!fullName.trim()) {
      setDetailsError("Please enter your full name.");
      const el = document.getElementById("customer-fullname-input");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
      return;
    }

    const phoneValidation = validateAndNormalizeCustomerPhone(phone);
    if (!phoneValidation.isValid) {
      setDetailsError(phoneValidation.error || "Please enter a valid phone number.");
      const el = document.getElementById("customer-phone-input");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setDetailsError("Please enter a valid email address, or leave it blank.");
      const el = document.getElementById("customer-email-input");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
      return;
    }

    if (deliveryType === "delivery" && !selectedArea) {
      if (deliveryAreaOptions.length > 0) {
        setSelectedArea(deliveryAreaOptions[0].name);
      } else {
        setDeliveryError("Please choose your delivery area.");
        setIsAreaModalOpen(true);
        return;
      }
    }

    if (deliveryType === "delivery" && !streetAddress.trim()) {
      setDeliveryError("Please enter your street address.");
      const el = document.getElementById("customer-address-input");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
      return;
    }

    setCurrentStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const idempotencyKeyRef = useRef<string | null>(null);

  // Step 3 Proceed to Place Order & Ready to Pay
  const handlePlaceOrder = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setPaymentError(null);
    const now = new Date();
    const formattedDate = now.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }) + " · " + now.toLocaleTimeString("en-GB", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }) + " WAT";

    setCreatedOrderDate(formattedDate);

    const phoneValidation = validateAndNormalizeCustomerPhone(phone);
    if (!phoneValidation.isValid) {
      setPaymentError(phoneValidation.error || "Please enter a valid phone number.");
      setIsSubmitting(false);
      return;
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    }

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          storeSlug,
          customerName: fullName.trim(),
          customerPhone: phoneValidation.normalized || phone.trim(),
          customerEmail: email.trim() || `${(phoneValidation.normalized || phone.trim()).replace(/\D/g, "") || "guest"}@orders.ondar.ng`,
          deliveryType,
          deliveryState: deliveryType === "delivery" ? selectedState : undefined,
          deliveryArea: deliveryType === "delivery" ? selectedArea : undefined,
          deliveryAddress: deliveryType === "delivery" ? streetAddress.trim() : undefined,
          deliveryInstructions: deliveryInstructions.trim() || undefined,
          deliveryFeeKobo,
          processingFeeKobo,
          paymentRoute: activePaymentMethod === "paystack" ? "PAYSTACK" : "BANK_TRANSFER",
          customerNote: orderNote.trim() || undefined,
          customCheckoutToken: isCustomDeal ? customCheckout?.token : undefined,
          promoCode: !isCustomDeal && appliedPromo ? appliedPromo.code : undefined,
          items: items.map((it) => ({
            productId: it.productId,
            variantId: it.variantId,
            name: it.productName,
            priceKobo: it.priceKobo,
            quantity: it.quantity,
          })),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const serverSubtotalKobo = data.subtotalKobo !== undefined ? Number(data.subtotalKobo) : subtotalKobo;
        const serverDiscountKobo = data.discountKobo !== undefined ? Number(data.discountKobo) : discountKobo;
        const serverDeliveryFeeKobo = data.deliveryFeeKobo !== undefined ? Number(data.deliveryFeeKobo) : deliveryFeeKobo;
        const serverProcessingFeeKobo = data.processingFeeKobo !== undefined ? Number(data.processingFeeKobo) : processingFeeKobo;
        const serverTotalKobo = data.totalKobo !== undefined ? Number(data.totalKobo) : totalKobo;

        setPlacedOrderSnapshot({
          items: items.map((it) => ({ ...it })),
          subtotalKobo: serverSubtotalKobo,
          discountKobo: serverDiscountKobo,
          deliveryFeeKobo: serverDeliveryFeeKobo,
          processingFeeKobo: serverProcessingFeeKobo,
          totalKobo: serverTotalKobo,
        });
        setCreatedOrderId(data.orderId || null);
        setCreatedOrderNumber(data.orderNumber || 1048);
        setPublicToken(data.publicToken || "");
        if (data.bankDetails) {
          setBankDetails(data.bankDetails);
        }
        clearCart();
        idempotencyKeyRef.current = null;
        setCurrentStep(4);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        const errData = await res.json().catch(() => ({}));
        setPaymentError(
          errData.error || "Unable to place order. Please review your details and try again."
        );
      }
    } catch {
      setPaymentError("A network error occurred while placing your order. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePayNow = async () => {
    setIsInitializingPayment(true);
    setPaymentError(null);
    try {
      const res = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: createdOrderId,
          orderNumber: createdOrderNumber,
          publicToken,
        }),
      });

      const data = await res.json();
      if (res.ok && data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
      } else {
        setPaymentError(
          data.error || "Unable to open Paystack payment. Please try again."
        );
      }
    } catch {
      setPaymentError("Network error connecting to Paystack gateway.");
    } finally {
      setIsInitializingPayment(false);
    }
  };

  const cleanWhatsapp = formatToWhatsappNumber(whatsappNumber || phoneNumber);

  // Pre-filled WhatsApp message with product image, description, order number and price
  const whatsappMessage = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : `https://${storeSlug}.ondar.ng`;
    const primaryItem = items[0];
    const productImg = primaryItem?.imageUrl
      ? primaryItem.imageUrl.startsWith("http")
        ? primaryItem.imageUrl
        : `${origin}${primaryItem.imageUrl}`
      : "";

    const itemsSummary = items
      .map(
        (it) =>
          `🛍️ *${it.productName}*\nOption: ${it.variantTitle || "Standard"} | Qty: ${it.quantity}\nPrice: ₦${(
            (it.priceKobo * it.quantity) /
            100
          ).toLocaleString("en-NG")}`
      )
      .join("\n\n");

    return [
      `*Order #OND-${createdOrderNumber || 1048}*`,
      `*Store:* ${businessName}`,
      `*Customer:* ${fullName} (${formattedPhonePreview})`,
      ``,
      itemsSummary,
      productImg ? `\n📸 *Product Image:*\n${productImg}` : "",
      ``,
      `📍 *Fulfillment:* ${
        deliveryType === "delivery"
          ? `Delivery to ${streetAddress ? `${streetAddress}, ` : ""}${selectedArea}, ${selectedState}`
          : `Shop pickup at ${pickupAddress || `${selectedArea}, ${selectedState}`}`
      }`,
      `💰 *Total Amount:* ₦${totalFormatted}`,
      orderNote ? `📝 *Customer Note:* "${orderNote}"` : "",
      ``,
      `Hello ${businessName}, I started this order and would like to chat / negotiate before payment.`,
    ]
      .filter(Boolean)
      .join("\n");
  }, [
    businessName,
    createdOrderNumber,
    items,
    deliveryType,
    streetAddress,
    selectedArea,
    selectedState,
    pickupAddress,
    totalFormatted,
    fullName,
    formattedPhonePreview,
    orderNote,
  ]);

  const handleContinueToWhatsapp = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(whatsappMessage);
        setCopiedToast(true);
        setTimeout(() => setCopiedToast(false), 3500);
      }
    } catch {
      // Ignore clipboard write restrictions in certain browsers
    }

    if (!cleanWhatsapp) return;
    const targetUrl = getWhatsappChatUrl(cleanWhatsapp, whatsappMessage);
    if (targetUrl !== "#") {
      window.open(targetUrl, "_blank");
    }
  };

  return (
    <div className="min-h-screen bg-white antialiased text-neutral-950 flex flex-col justify-between">
      <div className="w-full flex-1 flex flex-col justify-between">
      <div>
        {/* Storefront Header */}
        <StorefrontHeader
          businessName={businessName}
          storeSlug={storeSlug}
          city={city}
          state={state}
          logoUrl={logoUrl}
          brandColor={brandColor}
          subtitle={tagline || "Everyday pieces, thoughtfully chosen"}
        />

        <main className="w-full max-w-xl mx-auto px-4 pt-4 pb-10">
          {/* Back Navigation Button at Every Checkout Step */}
          <div className="mb-2">
            {currentStep === 1 ? (
              <Link
                href={`/s/${storeSlug}/cart`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-neutral-900 py-1 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to cart</span>
              </Link>
            ) : currentStep === 3 ? (
              <button
                type="button"
                onClick={() => {
                  setCurrentStep(1);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-neutral-900 py-1 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to details</span>
              </button>
            ) : currentStep === 4 ? (
              <Link
                href={publicToken ? `/s/${storeSlug}/order/${publicToken}` : `/s/${storeSlug}`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-neutral-900 py-1 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{publicToken ? "View order tracking" : "Back to shop"}</span>
              </Link>
            ) : null}
          </div>
          {/* ============================================================== */}
          {/* SCREEN 4: AWAITING PAYMENT / READY TO PAY */}
          {/* ============================================================== */}
          {currentStep === 4 ? (
            <div className="space-y-4 animate-in fade-in pt-1">
              {/* Status badge */}
              <div>
                {isPaymentSent ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#E8F8EF] border border-[#A7F3D0] text-[#00A859] text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Payment reported · Awaiting vendor confirmation</span>
                  </span>
                ) : (
                  <span className="inline-block px-2.5 py-1 rounded-md bg-[#FEF3C7] text-[#92400E] text-xs font-semibold">
                    Awaiting payment
                  </span>
                )}
              </div>

              {/* Title & Order info */}
              <div>
                <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                  {isPaymentSent ? "Payment reported" : "Your order is ready to pay"}
                </h1>
                <p className="text-xs font-semibold text-gray-700 mt-2">
                  Order #OND-{createdOrderNumber || 1048}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {createdOrderDate || "21 Oct 2026 · 9:41am WAT"}
                </p>
              </div>

              {/* 6-Hour Stock Hold Banner (.hold) */}
              <div className="bg-[#FFF5DC] border border-[#F3DFA2] rounded-2xl p-3.5 flex items-center gap-3">
                <span className="text-2xl select-none" aria-hidden="true">
                  ⏳
                </span>
                <div className="text-xs text-[#7A5B12]">
                  <p className="font-extrabold text-[13px] text-[#14110F]">
                    Your items are reserved · {countdownFormatted} remaining
                  </p>
                  <p className="mt-0.5 leading-relaxed">
                    {isPaymentSent
                      ? `Payment claim submitted — stock stays held for ${CONFIG.HOLD_HOURS} hours while the seller confirms.`
                      : "Transfer the exact amount before the hold timer ends."}
                  </p>
                </div>
              </div>

              {/* Centered Transfer Amount (.amount) */}
              <div className="text-center py-2">
                <small className="text-[11.5px] text-[#8B847C] font-bold">
                  Transfer exactly
                </small>
                <div className="flex items-center justify-center gap-2">
                  <p className="text-[34px] font-black text-[#14110F] tracking-[-0.03em]">
                    ₦{totalFormatted}
                  </p>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(totalFormatted.replace(/,/g, ""), "amount")}
                    className="text-xs font-extrabold text-[#0B6B4B] bg-white border border-[#ECE6DC] px-2.5 py-1 rounded-lg hover:bg-[#F6F1E8] cursor-pointer"
                  >
                    {copiedField === "amount" ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="text-xs text-[#0B6B4B] font-semibold mt-0.5">
                  Products: ₦{subtotalNaira} ·{" "}
                  {deliveryType === "pickup"
                    ? "Pickup: Free"
                    : `Delivery: ${deliveryFeeKobo === 0 ? "Free" : `₦${deliveryFeeFormatted}`}`}
                  {processingFeeKobo > 0 ? ` · Fee: ₦${processingFeeFormatted}` : ""}
                </p>
              </div>

              {/* Payment Method Switcher (if merchant has Paystack enabled) */}
              {hasPaystack && (
                <div className="grid grid-cols-2 p-1 bg-neutral-100 rounded-2xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setActivePaymentMethod("paystack")}
                    className={`py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      activePaymentMethod === "paystack"
                        ? "bg-white text-neutral-900 shadow-xs"
                        : "text-neutral-500 hover:text-neutral-800"
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Card / Paystack</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePaymentMethod("bank_transfer")}
                    className={`py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      activePaymentMethod === "bank_transfer"
                        ? "bg-white text-neutral-900 shadow-xs"
                        : "text-neutral-500 hover:text-neutral-800"
                    }`}
                  >
                    <Building2 className="w-4 h-4" />
                    <span>Bank Transfer</span>
                  </button>
                </div>
              )}

              {/* BANK TRANSFER DETAILS CARD (Prototype v3 Dark Gradient .bank Card) */}
              {activePaymentMethod === "bank_transfer" && (
                <div className="space-y-3">
                  {bankDetails ? (
                    <div className="relative overflow-hidden rounded-[22px] bg-gradient-to-br from-[#14110F] to-[#2B2622] text-white p-[18px] space-y-2">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-8 -bottom-8 w-32 h-32 rounded-full bg-[#E9B44C]/20"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <small className="text-[10.5px] tracking-[0.12em] uppercase text-white/60 font-bold">
                          {businessName} · {bankDetails.bankName}
                        </small>
                        <span className="text-[10px] font-bold text-[#FFE3A1] px-2 py-0.5 rounded-full bg-white/10">
                          Verified by NIBSS
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <p className="text-[26px] font-black font-mono tracking-[0.04em] text-white select-all">
                          {bankDetails.accountNumber}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            copyToClipboard(bankDetails.accountNumber, "account")
                          }
                          className="text-[11.5px] font-bold bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-[10px] flex items-center gap-1 cursor-pointer relative z-10"
                        >
                          {copiedField === "account" ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#E9B44C]" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>

                      <p className="text-[13.5px] font-semibold text-white/85">
                        {bankDetails.accountName}
                      </p>

                      {/* Payment Reference */}
                      <div className="pt-2.5 mt-1 border-t border-white/10 flex items-center justify-between text-xs">
                        <span className="text-white/70">
                          Reference:{" "}
                          <strong className="font-mono text-white select-all">
                            OND-{createdOrderNumber || 1048}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            copyToClipboard(
                              `OND-${createdOrderNumber || 1048}`,
                              "reference"
                            )
                          }
                          className="text-xs font-bold text-[#FFE3A1] flex items-center gap-1 hover:underline cursor-pointer relative z-10"
                        >
                          {copiedField === "reference" ? "Copied" : "Copy reference"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-white border border-[#ECE6DC] text-center text-xs text-[#4A4540]">
                      Payment details are being configured by the vendor.
                    </div>
                  )}

                  {/* Optional Sender Name for fast WhatsApp verification */}
                  {bankDetails && !isPaymentSent && (
                    <div className="p-3.5 rounded-2xl bg-white border border-[#ECE6DC] space-y-1.5">
                      <label
                        htmlFor="sender-name-input"
                        className="text-xs font-extrabold text-[#14110F] block"
                      >
                        Name on your transfer account{" "}
                        <span className="font-normal text-[#8B847C]">(optional)</span>
                      </label>
                      <input
                        id="sender-name-input"
                        type="text"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder="e.g. Tolu Adeyemi — helps confirm faster"
                        className="w-full border border-[#ECE6DC] rounded-xl px-3.5 py-2.5 text-xs text-[#14110F] placeholder:text-[#8B847C] focus:outline-none focus:border-[#00A859] bg-[#FBF8F3] focus:bg-white transition-colors"
                      />
                    </div>
                  )}

                  {/* Mandatory PRD Disclaimer */}
                  <div className="text-[11px] text-[#8B847C] text-center leading-relaxed">
                    Ondar does not hold your payment — pay only to the account shown above.
                  </div>
                </div>
              )}

              {/* PAYSTACK NOTICE CARD */}
              {activePaymentMethod === "paystack" && (
                <div className="bg-white border border-neutral-200 rounded-2xl p-4.5 space-y-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#00A859]" />
                    <h3 className="font-bold text-sm text-neutral-900">
                      Paystack Secure Checkout
                    </h3>
                  </div>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Pay instantly using your Debit Card, Apple Pay, Bank Transfer, or USSD code.
                    Your payment is settled directly to {businessName}&apos;s verified account.
                  </p>
                </div>
              )}

              {/* Products list card */}
              <div className="space-y-3">
                {items.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center gap-3.5 p-3 rounded-2xl bg-white border border-gray-200"
                  >
                    <div className="w-16 h-16 rounded-xl bg-gray-50 overflow-hidden flex-shrink-0 border border-gray-100">
                      <img
                        src={it.imageUrl}
                        alt={it.productName} width={64} height={64} decoding="async" onError={handleProductImageError}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-gray-900 text-sm leading-snug line-clamp-2">
                        {it.productName}
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {it.variantTitle || "Standard"} · Quantity {it.quantity}
                      </p>
                      <p className="text-sm font-bold text-gray-900 mt-1">
                        ₦{((it.priceKobo) / 100).toLocaleString("en-NG")} × {it.quantity}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Contact / Delivery Snapshot Card */}
              <div className="bg-white border border-gray-200 rounded-2xl p-4 space-y-1.5 text-xs text-gray-600">
                <div className="flex items-center justify-between text-sm font-bold text-gray-900 mb-1">
                  <span className="text-gray-500 font-normal">Contact</span>
                  <span>{fullName}</span>
                </div>
                <p className="font-medium text-gray-800">{formattedPhonePreview}</p>
                <p>
                  {deliveryType === "delivery"
                    ? `${selectedArea}, ${selectedState} · ${shippingOption === "express" ? "Express delivery" : "Standard delivery"}`
                    : `Shop pickup · ${pickupAddress || `${city}, ${state}`}`}
                </p>
                <p className="text-gray-400">
                  {email ? email : "Email not added"}
                </p>
              </div>

              {/* Live Order Tracking Card */}
              {publicToken && (
                <div className="bg-[#E8F8EF] border border-[#A7F3D0] rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#00A859] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Live Order Tracking</span>
                    </span>
                    <span className="text-[11px] font-semibold text-neutral-500">
                      Order #OND-{createdOrderNumber || 1048}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-700 leading-relaxed">
                    Track your payment confirmation, order packaging, and delivery dispatch in real time.
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      href={`/s/${storeSlug}/order/${publicToken}`}
                      className="flex-1 h-10 rounded-xl bg-[#00A859] hover:bg-[#008f4c] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
                    >
                      <span>Track Order Status</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(
                          getOrderTrackingUrl(storeSlug, publicToken).fullUrl,
                          "trackingLink"
                        )
                      }
                      className="h-10 px-3 rounded-xl bg-white border border-[#A7F3D0] text-[#00A859] text-xs font-bold hover:bg-neutral-50 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {copiedField === "trackingLink" ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <p className="text-xs text-gray-500 leading-relaxed pt-1">
                If you leave now, use this order link to return. You won&apos;t need to create another order.
              </p>
            </div>
          ) : customCheckout?.status === "EXPIRED" ? (
            <div className="bg-amber-50 border border-amber-200 rounded-3xl p-6 text-center my-6 space-y-3">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <Clock className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-neutral-900">This offer has expired</h2>
              <p className="text-xs text-neutral-600 max-w-[280px] mx-auto leading-relaxed">
                Custom checkout links are held for 24 hours. The reserved items have been returned to inventory.
              </p>
              {cleanWhatsapp && (
                <a
                  href={getWhatsappChatUrl(
                    cleanWhatsapp,
                    `Hi ${businessName}, my custom checkout link has expired. Could you generate a new link for me?`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] text-white font-bold text-xs shadow-xs"
                >
                  <WhatsAppIcon className="w-4 h-4 fill-white" />
                  <span>Message on WhatsApp</span>
                </a>
              )}
            </div>
          ) : customCheckout?.status === "NOT_FOUND" ? (
            <div className="bg-neutral-50 border border-neutral-200 rounded-3xl p-6 text-center my-6 space-y-3">
              <div className="w-12 h-12 rounded-full bg-neutral-100 text-neutral-600 flex items-center justify-center mx-auto">
                <Info className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-neutral-900">Offer link not found</h2>
              <p className="text-xs text-neutral-600 max-w-[280px] mx-auto leading-relaxed">
                This custom checkout link may be invalid or no longer available.
              </p>
              <Link
                href={`/s/${storeSlug}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#00A859] text-white font-bold text-xs"
              >
                <span>Visit Storefront</span>
              </Link>
            </div>
          ) : customCheckout?.status === "USED" ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 text-center my-6 space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#00A859] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-neutral-900">Order Already Placed</h2>
              <p className="text-xs text-neutral-600 max-w-[280px] mx-auto leading-relaxed">
                This custom checkout offer has already been completed.
              </p>
              <Link
                href={`/s/${storeSlug}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#00A859] text-white font-bold text-xs"
              >
                <span>Visit Storefront</span>
              </Link>
            </div>
          ) : (
            <>
              {/* Stepper Progress Pill (C02) */}
              <div className="w-full mt-1 mb-3">
                <span className="inline-block px-3 py-1 rounded-full bg-[#EFE9DE] text-[#14110F] text-xs font-bold">
                  {currentStep === 1 ? "1 · Delivery details" : "2 · Review order"}
                </span>
              </div>

              {/* ============================================================== */}
              {/* STEP 1: DELIVERY & CUSTOMER DETAILS (Screen C02) */}
              {/* ============================================================== */}
              {currentStep === 1 && (
                <div className="animate-in fade-in space-y-4">
                  <div>
                    <h1 className="text-2xl font-black text-neutral-900 tracking-tight">
                      Checkout
                    </h1>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {businessName} · {totalCount} {totalCount === 1 ? "item" : "items"}
                    </p>
                  </div>

                  {/* Empty Bag Warning Guard */}
                  {isBagEmpty ? (
                    <div className="py-12 px-6 rounded-2xl bg-white border border-neutral-200 text-center space-y-4 shadow-sm my-4">
                      <div className="w-16 h-16 rounded-full bg-emerald-50 text-[#00A859] flex items-center justify-center mx-auto">
                        <ShoppingBag className="w-8 h-8 stroke-[1.75]" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-base font-bold text-neutral-900">Your shopping bag is empty</h3>
                        <p className="text-xs text-neutral-500 max-w-[280px] mx-auto leading-relaxed">
                          You haven&apos;t added any items to your bag yet. Browse the store catalog to choose items before checkout.
                        </p>
                      </div>
                      <Link
                        href={`/s/${storeSlug}`}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#00A859] hover:bg-[#008f4c] text-white text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                      >
                        <Store className="w-4 h-4" />
                        <span>Browse Store Catalog</span>
                      </Link>
                    </div>
                  ) : (
                    <>
                      {/* Prominent Items In Your Order Card */}
                      <div className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-2xs space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <ShoppingBag className="w-4 h-4 text-[#00A859]" />
                            <h3 className="text-xs font-bold text-neutral-900 uppercase tracking-wider">
                              Items in your order ({totalCount})
                            </h3>
                          </div>
                          {!isCustomDeal && (
                            <Link
                              href={`/s/${storeSlug}/cart`}
                              className="text-[11px] font-bold text-[#00A859] hover:underline"
                            >
                              Edit bag
                            </Link>
                          )}
                        </div>

                        <div className="divide-y divide-neutral-100">
                          {items.map((it) => {
                            const lineTotal = (
                              (Math.max(0, Number(it.priceKobo || 0)) * (Number(it.quantity) || 1)) /
                              100
                            ).toLocaleString("en-NG");
                            const unitNaira = (
                              Math.max(0, Number(it.priceKobo || 0)) / 100
                            ).toLocaleString("en-NG");
                            return (
                              <div key={it.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3">
                                <div className="w-12 h-12 rounded-xl bg-neutral-100 border border-neutral-200/60 overflow-hidden flex-shrink-0 flex items-center justify-center">
                                  {it.imageUrl && it.imageUrl !== "/sample-product.png" ? (
                                    <img
                                      src={it.imageUrl}
                                      alt={it.productName} width={48} height={48} decoding="async" onError={handleProductImageError}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <ShoppingBag className="w-5 h-5 text-neutral-400 stroke-[1.5]" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h4 className="text-xs font-bold text-neutral-900 truncate">
                                    {it.productName}
                                  </h4>
                                  <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
                                    {it.variantTitle && it.variantTitle !== "Standard"
                                      ? `${it.variantTitle} · `
                                      : ""}
                                    Qty {it.quantity} × ₦{unitNaira}
                                  </p>
                                </div>
                                <div className="text-right flex-shrink-0 flex flex-col items-end gap-1.5">
                                  <span className="text-xs font-black text-neutral-900">
                                    ₦{lineTotal}
                                  </span>
                                  {!isCustomDeal && !directItem && cartItems.length > 0 && (
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => updateQuantity(it.id, -1)}
                                        aria-label={`Decrease ${it.productName} quantity`}
                                        className="w-6 h-6 rounded-lg border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 flex items-center justify-center text-neutral-700 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => updateQuantity(it.id, 1)}
                                        aria-label={`Increase ${it.productName} quantity`}
                                        className="w-6 h-6 rounded-lg border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 flex items-center justify-center text-neutral-700 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => removeItem(it.id)}
                                        aria-label={`Remove ${it.productName}`}
                                        className="w-6 h-6 rounded-lg border border-red-100 bg-red-50 hover:bg-red-100 flex items-center justify-center text-red-600 cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Special Negotiated Offer Banner */}
                      {isCustomDeal && (
                        <div className="bg-[#E8F8EF] border border-[#A7F3D0] rounded-2xl p-3.5 space-y-1.5 shadow-2xs">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-[#00A859] animate-pulse" />
                            <p className="text-xs font-bold text-emerald-950">Exclusive Negotiated Offer</p>
                          </div>
                          <p className="text-[11px] text-emerald-800 leading-snug">
                            Stock is reserved for you. Complete checkout to confirm.
                          </p>
                          {customCheckout?.note && (
                            <p className="text-[11px] font-medium text-emerald-900 bg-white/80 px-2.5 py-1 rounded-lg border border-emerald-200 mt-1">
                              Seller Note: &ldquo;{customCheckout.note}&rdquo;
                            </p>
                          )}
                        </div>
                      )}

                  {/* Delivery vs Pickup Toggle */}
                  {isDeliveryAvailable && isPickupAvailable ? (
                    <div className="grid grid-cols-2 p-1 bg-neutral-100 rounded-xl gap-1">
                      <button
                        type="button"
                        onClick={() => setDeliveryType("delivery")}
                        className={`h-10 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          deliveryType === "delivery"
                            ? "bg-white text-neutral-950 shadow-xs"
                            : "text-neutral-600 hover:text-neutral-950"
                        }`}
                      >
                        <Truck className="w-4 h-4" />
                        <span>Delivery</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeliveryType("pickup")}
                        className={`h-10 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          deliveryType === "pickup"
                            ? "bg-white text-neutral-950 shadow-xs"
                            : "text-neutral-600 hover:text-neutral-950"
                        }`}
                      >
                        <Store className="w-4 h-4" />
                        <span>Pickup</span>
                      </button>
                    </div>
                  ) : null}

                  {deliveryError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                      {deliveryError}
                    </div>
                  )}

                  {detailsError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                      {detailsError}
                    </div>
                  )}

                  <div className="space-y-4">
                      {/* 1. CUSTOMER CONTACT DETAILS (Prominent at top of checkout) */}
                      <div className="p-4 rounded-2xl border border-neutral-200 bg-white space-y-3.5 shadow-xs">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                            <User className="w-4 h-4 text-[#00A859]" />
                            <span>Your contact details</span>
                          </h2>
                          <span className="text-[11px] font-semibold text-neutral-400">* Required</span>
                        </div>

                        {/* Full Name */}
                        <div>
                          <label htmlFor="customer-fullname-input" className="text-xs font-bold text-neutral-900 block mb-1.5">
                            Full name *
                          </label>
                          <input
                            id="customer-fullname-input"
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => {
                              setFullName(e.target.value);
                              if (detailsError) setDetailsError("");
                            }}
                            placeholder="Enter your full name"
                            className={`w-full border rounded-xl px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none transition-colors bg-white ${
                              detailsError && !fullName.trim()
                                ? "border-red-500 focus:border-red-600 bg-red-50/20 ring-1 ring-red-500"
                                : "border-neutral-200 focus:border-[#00A859]"
                            }`}
                          />
                          {detailsError && !fullName.trim() && (
                            <p className="text-xs text-red-600 mt-1.5 font-semibold">
                              Please enter your full name to continue.
                            </p>
                          )}
                        </div>

                        {/* Phone Number */}
                        {(() => {
                          const phoneCheck = validateAndNormalizeCustomerPhone(phone);
                          const hasPhoneError = Boolean(detailsError && !phoneCheck.isValid);
                          const isExplicitIntl = phone.trim().startsWith("+") && !phone.trim().startsWith("+234");
                          return (
                            <div>
                              <label htmlFor="customer-phone-input" className="text-xs font-bold text-neutral-900 block mb-1.5">
                                Phone number *
                              </label>
                              <div
                                className={`flex items-center border rounded-xl bg-white overflow-hidden transition-colors ${
                                  hasPhoneError
                                    ? "border-red-500 ring-1 ring-red-500 bg-red-50/20"
                                    : "border-neutral-200 focus-within:border-[#00A859]"
                                }`}
                              >
                                {!isExplicitIntl && (
                                  <span className="px-3 py-3 text-xs font-bold text-neutral-700 bg-neutral-50 border-r border-neutral-200 select-none">
                                    +234
                                  </span>
                                )}
                                <input
                                  id="customer-phone-input"
                                  type="tel"
                                  inputMode="tel"
                                  required
                                  value={phone}
                                  onChange={(e) => {
                                    let val = e.target.value;
                                    // Strip redundant +234 / 234 prefix when pasted into the +234-prefixed box
                                    const compact = val.replace(/\s+/g, "");
                                    if (compact.startsWith("+2340")) {
                                      val = compact.slice(5);
                                    } else if (compact.startsWith("+234")) {
                                      val = compact.slice(4);
                                    } else if (compact.startsWith("2340") && compact.length >= 14) {
                                      val = compact.slice(4);
                                    } else if (compact.startsWith("234") && compact.length >= 13) {
                                      val = compact.slice(3);
                                    }
                                    setPhone(val);
                                    if (detailsError) setDetailsError("");
                                  }}
                                  onBlur={() => {
                                    if (phone.trim()) {
                                      setPhone(formatNigerianInputSubscriber(phone));
                                    }
                                  }}
                                  placeholder="803 123 4567"
                                  className="flex-1 px-4 py-3 text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none bg-white"
                                />
                              </div>
                              <p className="text-[11px] text-[#8B847C] mt-1">
                                Used for delivery and order updates. Saved as{" "}
                                <span className="font-bold text-[#0B6B4B]">{formattedPhonePreview}</span>.
                              </p>
                              {hasPhoneError && (
                                <p className="text-xs text-red-600 mt-1.5 font-semibold">
                                  {phoneCheck.error || "Please enter a valid phone number to continue."}
                                </p>
                              )}
                            </div>
                          );
                        })()}

                        {/* Email (optional — to send order tracking link) */}
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label htmlFor="customer-email-input" className="text-xs font-bold text-neutral-900">
                              Email <span className="font-normal text-neutral-500">(optional — to send your order tracking link)</span>
                            </label>
                            <span className="text-[11px] text-neutral-400 font-medium">Optional</span>
                          </div>
                          <input
                            id="customer-email-input"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900 bg-white"
                          />
                        </div>
                      </div>

                      {/* 2. FULFILMENT DETAILS */}
                      {deliveryType === "delivery" ? (
                        <div className="space-y-4">
                          {/* State Dropdown */}
                          <div>
                            <label className="text-xs font-bold text-neutral-900 block mb-1.5">
                              State
                            </label>
                            <div className="relative">
                              <select
                                value={selectedState}
                                onChange={(e) => {
                                  setSelectedState(e.target.value);
                                  setSelectedArea(null);
                                }}
                                className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-sm font-medium text-neutral-900 bg-white appearance-none focus:outline-none focus:border-[#00A859] cursor-pointer"
                              >
                                {availableStates.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown className="w-4 h-4 text-neutral-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </div>
                          </div>

                          {/* Area Trigger */}
                          <div>
                            <label className="text-xs font-bold text-neutral-900 block mb-1.5">
                              Area *
                            </label>
                            <button
                              type="button"
                              onClick={() => setIsAreaModalOpen(true)}
                              className={`w-full border rounded-xl px-4 py-3 text-left bg-white hover:border-neutral-300 transition-colors flex items-center justify-between group cursor-pointer ${
                                deliveryError && !selectedArea ? "border-red-500 ring-1 ring-red-500" : "border-neutral-200"
                              }`}
                            >
                              {selectedArea && currentSelectedAreaObj ? (
                                <div className="min-w-0 pr-2">
                                  <p className="text-sm font-bold text-neutral-900 truncate">
                                    {currentSelectedAreaObj.name}
                                  </p>
                                  <p className="text-xs text-neutral-500 mt-0.5 truncate">
                                    {currentSelectedAreaObj.deliveryName} · {currentSelectedAreaObj.isFree ? "Free" : `₦${currentSelectedAreaObj.feeNaira.toLocaleString("en-NG")}`} · {currentSelectedAreaObj.estimatedDelivery || "1–2 business days"}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-sm text-neutral-400 font-normal">
                                  Choose delivery area...
                                </span>
                              )}
                              <ChevronDown className="w-4 h-4 text-neutral-400 group-hover:text-neutral-600 flex-shrink-0" />
                            </button>
                            {deliveryError && !selectedArea && (
                              <p className="text-xs text-red-600 mt-1 font-semibold">
                                Please select a delivery area.
                              </p>
                            )}
                          </div>

                          {/* Fee indicator Callout */}
                          {!selectedArea ? (
                            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 flex items-start gap-3">
                              <Info className="w-4 h-4 text-neutral-500 flex-shrink-0 mt-0.5" />
                              <div className="text-xs text-neutral-600 leading-relaxed">
                                <p className="font-bold text-neutral-800">{hasRealRates ? "Your fee will appear here" : "Ask the seller about delivery"}</p>
                                <p className="mt-0.5">
                                  {hasRealRates ? `We calculate your fee from ${businessName}'s rates as soon as you pick an area.` : "Delivery fees are confirmed directly with the seller."}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="p-3.5 rounded-xl bg-[#E8F8EF] border border-[#A7F3D0] flex items-center justify-between">
                              <div>
                                <p className="text-xs font-bold text-[#00A859]">
                                  Delivery to {currentSelectedAreaObj?.name}
                                </p>
                                <p className="text-xs text-neutral-600 mt-0.5">
                                  {currentSelectedAreaObj?.deliveryName} · {currentSelectedAreaObj?.estimatedDelivery || "1–2 business days"}
                                </p>
                              </div>
                              <span className="text-sm font-black text-neutral-900">
                                {currentSelectedAreaObj?.isFree ? (
                                  <span className="text-[#00A859]">Free</span>
                                ) : (
                                  `₦${(currentSelectedAreaObj?.feeNaira || 0).toLocaleString("en-NG")}`
                                )}
                              </span>
                            </div>
                          )}

                          {/* Delivery Address */}
                          <div>
                            <label htmlFor="customer-address-input" className="text-xs font-bold text-neutral-900 block mb-1.5">
                              Delivery address *
                            </label>
                            <input
                              id="customer-address-input"
                              type="text"
                              required
                              value={streetAddress}
                              onChange={(e) => {
                                setStreetAddress(e.target.value);
                                if (deliveryError) setDeliveryError("");
                              }}
                              placeholder="e.g. 14 Aina Street, Off Allen Avenue"
                              className={`w-full border rounded-xl px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none transition-colors bg-white ${
                                deliveryError && !streetAddress.trim()
                                  ? "border-red-500 focus:border-red-600 bg-red-50/20 ring-1 ring-red-500"
                                  : "border-neutral-200 focus:border-[#00A859]"
                              }`}
                            />
                            {deliveryError && !streetAddress.trim() && (
                              <p className="text-xs text-red-600 mt-1 font-semibold">
                                Please enter your delivery address.
                              </p>
                            )}
                          </div>

                          {/* Delivery Note (always visible under delivery address, NOT hidden alongside promo code) */}
                          <div>
                            <label htmlFor="customer-delivery-note-input" className="text-xs font-bold text-neutral-900 block mb-1.5">
                              Delivery note <span className="font-normal text-neutral-500">(optional)</span>
                            </label>
                            <input
                              id="customer-delivery-note-input"
                              type="text"
                              value={deliveryInstructions}
                              onChange={(e) => setDeliveryInstructions(e.target.value)}
                              placeholder="Gate code, call on arrival, landmark..."
                              className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900 bg-white"
                            />
                          </div>

                        </div>
                      ) : (
                        /* PICKUP DETAILS */
                        <div className="space-y-4">
                          <InteractivePickupMap
                            businessName={businessName}
                            city={city}
                            state={state}
                            pickupAddress={pickupAddress}
                          />
                        </div>
                      )}

                      {/* Collapsed "Add note or promo code" */}
                      <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setShowNoteOrPromo((v) => !v)}
                          className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-bold text-neutral-800 hover:bg-neutral-50 cursor-pointer"
                        >
                          <span>
                            Add note or promo code
                            {(appliedPromo || orderNote.trim() || deliveryInstructions.trim()) ? " (added)" : ""}
                          </span>
                          <ChevronDown className={`w-4 h-4 text-neutral-500 transition-transform ${showNoteOrPromo ? "rotate-180" : ""}`} />
                        </button>

                        {showNoteOrPromo && (
                          <div className="px-4 pb-4 pt-2 border-t border-neutral-100 space-y-3 bg-white">
                            <div>
                              <label className="text-xs font-bold text-neutral-900 block mb-1">
                                Order note <span className="font-normal text-neutral-400">(optional)</span>
                              </label>
                              <input
                                type="text"
                                value={orderNote}
                                onChange={(e) => setOrderNote(e.target.value)}
                                placeholder={`Anything you'd like ${businessName} to know?`}
                                className="w-full border border-neutral-200 rounded-xl px-3.5 py-2.5 text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900 bg-white"
                              />
                            </div>

                            {!isCustomDeal && (
                              <div className="space-y-1.5">
                                <label className="text-xs font-bold text-neutral-900 block">
                                  Promo code <span className="font-normal text-neutral-400">(optional)</span>
                                </label>
                                {appliedPromo ? (
                                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-neutral-100 border border-neutral-200">
                                    <div className="text-xs">
                                      <span className="font-mono font-black text-neutral-950">{appliedPromo.code}</span>
                                      <span className="text-neutral-600 font-semibold ml-2">({appliedPromo.label})</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAppliedPromo(null);
                                        setPromoError(null);
                                        try {
                                          sessionStorage.removeItem(`ondar_promo_${storeSlug.toLowerCase().trim()}`);
                                        } catch {}
                                      }}
                                      className="text-[11px] font-bold text-[#E4572E] hover:underline cursor-pointer"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                ) : (
                                  <div className="space-y-1.5">
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="text"
                                        value={promoInput}
                                        onChange={(e) => {
                                          setPromoInput(e.target.value.toUpperCase());
                                          if (promoError) setPromoError(null);
                                        }}
                                        placeholder="Enter promo code"
                                        className="flex-1 min-w-0 border border-neutral-300 bg-white rounded-xl px-3 py-2.5 text-xs font-mono font-bold uppercase text-neutral-950 placeholder:font-sans placeholder:normal-case placeholder:font-normal placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
                                      />
                                      <button
                                        type="button"
                                        onClick={handleApplyPromo}
                                        disabled={isValidatingPromo || !promoInput.trim()}
                                        style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                                        className="px-4 py-2 rounded-xl disabled:bg-neutral-300 text-xs font-extrabold cursor-pointer transition-opacity hover:opacity-90"
                                      >
                                        {isValidatingPromo ? "..." : "Apply"}
                                      </button>
                                    </div>
                                    {promoError && (
                                      <p className="text-xs text-[#E4572E] font-semibold">{promoError}</p>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                  {/* Collapsible Order Summary (collapsed by default) */}
                  <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden mt-4">
                    <button
                      type="button"
                      onClick={() => setShowOrderSummary((v) => !v)}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-neutral-50 cursor-pointer"
                    >
                      <span className="text-xs font-bold text-neutral-700">
                        Order summary ({totalCount} {totalCount === 1 ? "item" : "items"})
                      </span>
                      <span className="flex items-center gap-2 text-sm font-black text-neutral-900">
                        <span>
                          ₦{selectedArea || deliveryType === "pickup" ? totalFormatted : (discountedSubtotalKobo / 100).toLocaleString("en-NG")}
                        </span>
                        <ChevronDown className={`w-4 h-4 text-neutral-500 transition-transform ${showOrderSummary ? "rotate-180" : ""}`} />
                      </span>
                    </button>

                    {showOrderSummary && (
                      <div className="px-4 pb-4 pt-2 border-t border-neutral-100 space-y-2">
                        <div className="flex items-center justify-between text-xs text-neutral-600">
                          <span>Products subtotal</span>
                          <span className="font-bold text-neutral-900">₦{subtotalNaira}</span>
                        </div>
                        {discountKobo > 0 && (
                          <div className="flex items-center justify-between text-xs text-emerald-700">
                            <span>Promo discount ({appliedPromo?.code})</span>
                            <span className="font-bold">-₦{discountFormatted}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-xs text-neutral-600">
                          <span>{deliveryType === "delivery" ? "Delivery fee" : "Pickup"}</span>
                          <span className="font-bold text-neutral-900">
                            {deliveryType === "delivery"
                              ? selectedArea
                                ? deliveryFeeKobo === 0
                                  ? (!hasRealRates ? "Ask the seller" : "Free")
                                  : `₦${deliveryFeeFormatted}`
                                : "Not selected"
                              : "Free"}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  </>
                )}
                </div>
              )}

              {/* ============================================================== */}
              {/* STEP 3: REVIEW ORDER ("One last look", Screen media_1792576628573_0e84ba3d.png) */}
              {/* ============================================================== */}
              {currentStep === 3 && (
                <div className="mt-4 animate-in fade-in space-y-4">
                  <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                    One last look
                  </h1>

                  {/* Product items card */}
                  <div className="space-y-3">
                    {items.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center gap-3.5 p-3 rounded-2xl bg-white border border-gray-200"
                      >
                        <div className="w-16 h-16 rounded-xl bg-gray-50 overflow-hidden flex-shrink-0 border border-gray-100">
                          <img
                            src={it.imageUrl}
                            alt={it.productName} width={64} height={64} decoding="async" onError={handleProductImageError}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-gray-900 text-sm leading-snug line-clamp-2">
                            {it.productName}
                          </h3>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {it.variantTitle || "Standard"} · Quantity {it.quantity}
                          </p>
                          <p className="text-sm font-bold text-gray-900 mt-1">
                            ₦{((it.priceKobo) / 100).toLocaleString("en-NG")} × {it.quantity}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Contact card */}
                  <div className="bg-white border border-gray-200 rounded-2xl p-4 space-y-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm text-gray-900">Contact</h4>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(1)}
                        className="text-xs font-bold text-[#00A859] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                    <p className="text-sm font-medium text-gray-800">{fullName}</p>
                    <p className="text-xs text-gray-600">{formattedPhonePreview}</p>
                    <p className="text-xs text-gray-400 pt-0.5">
                      {email ? email : "Email not added"} ·{" "}
                      {orderNote ? `Note: "${orderNote}"` : "No order note"}
                    </p>
                  </div>

                  {/* Delivery / Pickup details card */}
                  <div className="bg-white border border-gray-200 rounded-2xl p-4 space-y-1">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm text-gray-900">
                        {deliveryType === "delivery" ? "Delivery" : "Pickup"}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(1)}
                        className="text-xs font-bold text-[#00A859] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                    {deliveryType === "delivery" ? (
                      <>
                        <p className="text-sm font-medium text-gray-800">
                          {streetAddress}, {selectedArea}, {selectedState}
                        </p>
                        <p className="text-xs text-gray-500">
                          {shippingOption === "express" ? "Express delivery · Next business day" : "Standard delivery · 1–2 business days"}
                        </p>
                        {deliveryInstructions && (
                          <p className="text-xs text-gray-500 pt-0.5">
                            {deliveryInstructions}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-medium text-gray-800">
                          {pickupAddress || "24 Adeola Odeku Street"}, {selectedArea}, {selectedState}
                        </p>
                        <p className="text-xs text-gray-500">
                          Shop pickup · Free
                        </p>
                      </>
                    )}
                  </div>

                  {/* Payment Summary */}
                  <div className="bg-white border border-gray-200 rounded-2xl p-4 space-y-2 text-sm">
                    <h4 className="font-bold text-gray-900 mb-2">Payment summary</h4>
                    <div className="flex items-center justify-between text-gray-600">
                      <span>Subtotal</span>
                      <span className="font-semibold text-gray-900">₦{subtotalNaira}</span>
                    </div>
                    {discountKobo > 0 && (
                      <div className="flex items-center justify-between text-[#008751]">
                        <span>Promo discount ({appliedPromo?.code})</span>
                        <span className="font-semibold">-₦{discountFormatted}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-gray-600">
                      <span>{deliveryType === "delivery" ? "Delivery" : "Pickup"}</span>
                      <span className="font-semibold text-gray-900">
                        {deliveryFeeKobo === 0 ? (!hasRealRates && deliveryType === "delivery" ? "Ask the seller" : "Free") : `₦${deliveryFeeFormatted}`}
                      </span>
                    </div>
                    {processingFeeKobo > 0 && (
                      <div className="flex items-center justify-between text-gray-600">
                        <span>Payment processing fee</span>
                        <span className="font-semibold text-gray-900">
                          ₦{processingFeeFormatted}
                        </span>
                      </div>
                    )}
                    <div className="border-t border-gray-100 pt-2 flex items-center justify-between text-base font-bold text-gray-900">
                      <span>Total</span>
                      <span>₦{totalFormatted}</span>
                    </div>
                  </div>

                  {/* Price Lock Guarantee Banner */}
                  <div className="bg-[#E8F8EF] rounded-2xl p-4 flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full border-2 border-[#00A859] flex items-center justify-center text-[#00A859] font-bold text-xs flex-shrink-0 mt-0.5">
                      i
                    </div>
                    <div className="text-xs text-[#0f5132]">
                      <h4 className="font-bold text-sm text-[#00A859]">
                        Your price locks when you place the order
                      </h4>
                      <p className="mt-1 leading-relaxed">
                        We&apos;ll recheck price and stock first. If anything changed, you&apos;ll review it before confirming. Your item is then held for {CONFIG.HOLD_HOURS} hours to complete payment.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ============================================================== */}
      {/* STICKY BOTTOM BARS FOR ALL STEPS */}
      {/* ============================================================== */}
      <div className="sticky bottom-0 left-0 right-0 z-20 bg-white/95 backdrop-blur-md border-t border-neutral-200">
        <div className="w-full max-w-xl mx-auto p-4">
          {/* Step 1 Bottom Bar */}
          {currentStep === 1 && (
            <div>
              <button
                type="button"
                onClick={handleProceedToReview}
                disabled={isBagEmpty}
                style={!isBagEmpty ? { backgroundColor: theme.accentHex, color: theme.accentTextHex } : undefined}
                className="w-full disabled:bg-neutral-300 disabled:text-neutral-500 disabled:cursor-not-allowed font-bold rounded-2xl py-3.5 flex items-center justify-center text-center cursor-pointer transition-opacity hover:opacity-95 active:scale-[0.99]"
              >
                {isBagEmpty
                  ? "Your bag is empty · ₦0"
                  : deliveryType === "pickup"
                  ? `Review pickup order · ₦${subtotalNaira}`
                  : `Continue to review · ₦${totalFormatted}`}
              </button>
              <div className="text-center mt-2">
                <Link
                  href={`/s/${storeSlug}/cart`}
                  className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-950 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to bag</span>
                </Link>
              </div>
            </div>
          )}

          {/* Step 3 Bottom Bar ("One last look") */}
          {currentStep === 3 && (
            <>
              <p className="text-sm font-bold text-neutral-950 mb-2">
                You&apos;ll pay exactly ₦{totalFormatted}
              </p>
              {paymentError && (
                <div className="p-3 mb-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium text-center animate-in fade-in">
                  {paymentError}
                </div>
              )}
              <button
                type="button"
                onClick={handlePlaceOrder}
                disabled={isSubmitting}
                style={!isSubmitting ? { backgroundColor: theme.accentHex, color: theme.accentTextHex } : undefined}
                className="w-full disabled:bg-neutral-300 disabled:text-neutral-500 font-bold rounded-2xl py-3.5 flex items-center justify-center text-center cursor-pointer transition-opacity hover:opacity-95"
              >
                {isSubmitting ? "Placing order..." : `Pay ₦${totalFormatted} by bank transfer`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrentStep(1);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="w-full mt-2 h-11 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-900 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to edit details</span>
              </button>
              <p className="text-xs text-neutral-500 text-center mt-2.5 leading-snug">
                Reserves your items for {CONFIG.HOLD_HOURS} hours · Pay directly to {businessName}
              </p>
            </>
          )}

          {/* Step 4 Bottom Bar */}
          {currentStep === 4 && (
            <div className="space-y-2.5">
              {/* Copied notification toast */}
              {copiedToast && (
                <div className="p-2.5 rounded-xl bg-[#E8F8EF] border border-[#A7F3D0] text-[#00A859] text-xs font-semibold text-center animate-in fade-in">
                  ✓ Order details copied! Opening WhatsApp...
                </div>
              )}

              {/* Payment error banner if any */}
              {paymentError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium text-center animate-in fade-in">
                  {paymentError}
                </div>
              )}

              {/* If payment reported */}
              {isPaymentSent ? (
                <div className="space-y-2.5">
                  <div className="p-3.5 rounded-xl bg-[#E8F8EF] border border-[#A7F3D0] text-[#00A859] text-xs font-bold text-center flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    <span>Payment Claimed · Awaiting Confirmation</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleContinueToWhatsapp}
                    className="w-full bg-[#25D366] hover:bg-[#20ba59] text-white font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 text-center cursor-pointer transition-colors shadow-xs"
                  >
                    <WhatsAppIcon className="w-5 h-5 text-white" />
                    <span>Send confirmation on WhatsApp</span>
                  </button>

                  {publicToken && (
                    <Link
                      href={`/s/${storeSlug}/order/${publicToken}`}
                      className="w-full bg-white hover:bg-neutral-50 text-neutral-800 border border-neutral-300 font-bold rounded-xl py-3 flex items-center justify-center gap-2 text-center cursor-pointer transition-colors text-xs"
                    >
                      <ExternalLink className="w-4 h-4 text-[#00A859]" />
                      <span>View Live Order Tracking Page</span>
                    </Link>
                  )}

                  <p className="text-[11px] text-neutral-400 text-center">
                    Seller will verify your bank transfer and update the order status.
                  </p>
                </div>
              ) : activePaymentMethod === "bank_transfer" ? (
                /* Bank Transfer Action Buttons */
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleMarkPaymentSent}
                    disabled={isClaimingPayment}
                    className="w-full bg-[#00A859] hover:bg-[#008f4c] disabled:opacity-75 text-white font-bold rounded-xl py-3.5 flex items-center justify-center gap-2 text-center cursor-pointer transition-colors shadow-2xs"
                  >
                    {isClaimingPayment ? (
                      <span className="text-sm font-semibold">Updating status...</span>
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5 stroke-[2.2]" />
                        <span>I have sent the payment</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleContinueToWhatsapp}
                    className="w-full bg-[#E8F8EF] hover:bg-[#d4f2e1] text-[#00A859] border border-[#A7F3D0] font-semibold rounded-xl py-3.5 flex items-center justify-center gap-2 text-center cursor-pointer transition-colors"
                  >
                    <WhatsAppIcon className="w-5 h-5 text-[#25D366]" />
                    <span>Continue to WhatsApp</span>
                  </button>

                  {publicToken && (
                    <Link
                      href={`/s/${storeSlug}/order/${publicToken}`}
                      className="w-full bg-white hover:bg-neutral-50 text-neutral-800 border border-neutral-300 font-bold rounded-xl py-3 flex items-center justify-center gap-2 text-center cursor-pointer transition-colors text-xs"
                    >
                      <ExternalLink className="w-4 h-4 text-[#00A859]" />
                      <span>Track Order Progress</span>
                    </Link>
                  )}

                  <p className="text-[11px] text-neutral-400 text-center">
                    Ondar does not hold your payment, pay only to the account shown.
                  </p>
                </div>
              ) : (
                /* Paystack Action Buttons */
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handlePayNow}
                    disabled={isInitializingPayment}
                    className="w-full bg-[#00A859] hover:bg-[#008f4c] disabled:opacity-75 text-white font-medium rounded-xl py-3.5 flex items-center justify-center gap-2 text-center cursor-pointer transition-colors shadow-2xs"
                  >
                    {isInitializingPayment ? (
                      <span className="text-sm font-semibold">Connecting to Paystack...</span>
                    ) : (
                      <>
                        <ArrowUpRight className="w-5 h-5 stroke-[2.2]" />
                        <span>Pay ₦{totalFormatted}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleContinueToWhatsapp}
                    className="w-full bg-[#E8F8EF] hover:bg-[#d4f2e1] text-[#00A859] border border-[#A7F3D0] font-semibold rounded-xl py-3.5 flex items-center justify-center gap-2 text-center cursor-pointer transition-colors"
                  >
                    <WhatsAppIcon className="w-5 h-5 text-[#25D366]" />
                    <span>Continue to WhatsApp</span>
                  </button>

                  <div className="text-center pt-0.5">
                    <p className="text-xs text-gray-400">
                      Continue to Paystack&apos;s secure payment gateway.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <p className="text-xs text-gray-400 text-center mt-3">
            Checkout powered by ondar
          </p>
        </div>
      </div>
    
      {/* Choose Delivery Area Modal (Screen C03) */}
      <ChooseDeliveryAreaModal
        businessName={businessName}
        state={selectedState}
        availableStates={availableStates}
        onStateChange={(newState) => {
          setSelectedState(newState);
          setSelectedArea(null);
        }}
        options={deliveryAreaOptions}
        currentArea={selectedArea}
        isOpen={isAreaModalOpen}
        onClose={() => setIsAreaModalOpen(false)}
        onConfirm={(option) => {
          setSelectedArea(option.name);
          setIsAreaModalOpen(false);
        }}
      />
      </div>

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