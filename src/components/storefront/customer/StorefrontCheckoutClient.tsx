"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { CheckCircle2, ChevronDown, Clock, Info } from "lucide-react";
import { StorefrontHeader } from "./StorefrontHeader";
import { StorefrontFooter } from "./StorefrontFooter";
import { StorefrontFloatingWhatsapp } from "../StorefrontFloatingWhatsapp";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { CONFIG } from "@/lib/config";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import type { ShippingStateRate } from "@/lib/shipping";
import type { DeliveryAreaOption } from "./ChooseDeliveryAreaModal";
import { getOrderTrackingUrl } from "@/lib/urls";
import {
  formatToWhatsappNumber,
  formatNigerianInputSubscriber,
  validateAndNormalizeCustomerPhone,
  getWhatsappChatUrl,
} from "@/lib/phone";
import { computePaystackProcessingFeeKobo } from "@/lib/fees";
import { computeFlashSaleUnitPrice, type PublicFlashPromo } from "@/lib/flashSalePrice";
import { OfficialReceiptCard } from "@/components/receipts/OfficialReceiptCard";
import { TrackingCodeCallout } from "@/components/receipts/TrackingCodeCallout";

export interface CustomCheckoutItem {
  productId: string;
  variantId?: string;
  name: string;
  priceKobo: number;
  priceNaira: number;
  quantity: number;
  imageUrl?: string;
  slug?: string;
}

export interface CustomCheckoutCustomerConfig {
  showContact?: boolean;
  showEmail?: boolean;
  showAddress?: boolean;
  prefillName?: string;
  prefillPhone?: string;
  prefillEmail?: string;
  prefillAddress?: string;
}

export interface CustomCheckoutData {
  token: string;
  note: string | null;
  status: "ACTIVE" | "EXPIRED" | "USED" | "NOT_FOUND";
  expiresAt: string;
  totalKobo: string;
  items: CustomCheckoutItem[];
  customerConfig?: CustomCheckoutCustomerConfig | null;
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
  previewTemplate?: string;
  activeFlashPromo?: PublicFlashPromo | null;
  productCategoryById?: Record<string, string | null>;
}

export function StorefrontCheckoutClient(props: StorefrontCheckoutProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <CheckoutContent {...props} />
    </CartProvider>
  );
}

function CheckoutContent({
  businessName,
  storeSlug,
  logoUrl,
  brandColor,
  city = "Lagos",
  state = "Lagos",
  tagline,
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
  previewTemplate,
  activeFlashPromo = null,
  productCategoryById = {},
}: StorefrontCheckoutProps) {
  const {
    items: cartItems,
    clearCart,
    isLoaded,
    addItem,
  } = useCart();

  const theme = resolveStorefrontAccent(brandColor);
  const isCustomDeal = Boolean(
    customCheckout?.status === "ACTIVE" && customCheckout.items.length > 0
  );

  // Order submission & post-order screens ("checkout" -> "transfer" -> "tracking")
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<number | null>(null);
  const [publicToken, setPublicToken] = useState("");
  const [senderName, setSenderName] = useState("");
  const [bankDetails, setBankDetails] = useState(initialBankDetails);
  const [isPaymentSent, setIsPaymentSent] = useState(false);
  const [isClaimingPayment, setIsClaimingPayment] = useState(false);
  const [isInitializingPayment, setIsInitializingPayment] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Promo state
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

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 1800);
  };

  // Seed direct buy item into cart when arriving from "Buy now"
  useEffect(() => {
    if (
      directItem &&
      isLoaded &&
      cartItems.length === 0 &&
      !createdOrderId &&
      !placedOrderSnapshot
    ) {
      addItem(
        {
          id: directItem.variantId
            ? `${directItem.productId}-${directItem.variantId}`
            : directItem.productId,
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
    if (placedOrderSnapshot) return placedOrderSnapshot.items;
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
          id: directItem.variantId
            ? `${directItem.productId}-${directItem.variantId}`
            : directItem.productId,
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
        quantity: Math.max(1, Number(it.quantity) || 1),
      }));
    }
    return [];
  }, [placedOrderSnapshot, isCustomDeal, customCheckout, cartItems, directItem]);

  const isBagEmpty = isLoaded && !isCustomDeal && !createdOrderId && items.length === 0;
  const totalCount = useMemo(
    () => items.reduce((acc, it) => acc + it.quantity, 0),
    [items]
  );

  const hasRealRates = Boolean(shippingRates && shippingRates.length > 0);
  const isPickupAvailable = Boolean(pickupEnabled);
  const isDeliveryAvailable = hasRealRates || deliveryEnabled || !isPickupAvailable;

  const customFormCfg = isCustomDeal ? customCheckout?.customerConfig || null : null;
  const showContact = customFormCfg?.showContact !== false;
  const showEmail = customFormCfg?.showEmail !== false;
  const showAddress = customFormCfg?.showAddress !== false;

  // Customer & Fulfilment Form State
  const [fullName, setFullName] = useState(customFormCfg?.prefillName || "");
  const [phone, setPhone] = useState(customFormCfg?.prefillPhone || "");
  const [email, setEmail] = useState(customFormCfg?.prefillEmail || "");
  const [streetAddress, setStreetAddress] = useState(customFormCfg?.prefillAddress || "");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [showOrderSummary, setShowOrderSummary] = useState(false);
  const [showNoteOrPromo, setShowNoteOrPromo] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deliveryType, setDeliveryType] = useState<"delivery" | "pickup">(
    !showAddress
      ? "pickup"
      : !isDeliveryAvailable && isPickupAvailable
      ? "pickup"
      : "delivery"
  );
  const [selectedState, setSelectedState] = useState(
    hasRealRates && shippingRates[0] ? shippingRates[0].state : state || "Lagos"
  );
  const [selectedArea, setSelectedArea] = useState<string | null>(null);

  const activePaymentMethod: "paystack" | "bank_transfer" = hasPaystack
    ? "paystack"
    : "bank_transfer";

  // Stock hold countdown (HH:MM:SS matching HTML prototype `05:59:42`)
  const [secondsRemaining, setSecondsRemaining] = useState(CONFIG.HOLD_HOURS * 3600);

  useEffect(() => {
    if (!createdOrderId || isPaymentSent) return;
    const interval = setInterval(() => {
      setSecondsRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [createdOrderId, isPaymentSent]);

  const countdownFormatted = useMemo(() => {
    const hrs = Math.floor(secondsRemaining / 3600);
    const mins = Math.floor((secondsRemaining % 3600) / 60);
    const secs = secondsRemaining % 60;
    const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }, [secondsRemaining]);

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
        if (stateObj.feeKobo > 0 || stateObj.isFree || list.length === 0) {
          list.push({
            name: list.length === 0 ? stateObj.state : `Other areas in ${stateObj.state}`,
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
      return [];
    }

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

  // Returning-buyer autofill
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem("ondar_buyer_profile_v1");
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (parsed.fullName && !fullName) setFullName(String(parsed.fullName));
      if (parsed.phone && !phone)
        setPhone(formatNigerianInputSubscriber(String(parsed.phone)));
      if (parsed.email && !email) setEmail(String(parsed.email));
      if (parsed.streetAddress && !streetAddress)
        setStreetAddress(String(parsed.streetAddress));
      if (
        parsed.selectedState &&
        (!hasRealRates ||
          shippingRates.some(
            (s) => s.state.toLowerCase() === String(parsed.selectedState).toLowerCase()
          ))
      ) {
        setSelectedState(String(parsed.selectedState));
      }
      if (parsed.selectedArea) setSelectedArea(String(parsed.selectedArea));
    } catch {
      // ignore storage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pricing
  const rawDeliveryFeeKobo = useMemo(() => {
    if (placedOrderSnapshot) return placedOrderSnapshot.deliveryFeeKobo;
    if (deliveryType === "pickup") return 0;
    if (!selectedArea || !currentSelectedAreaObj) return 0;
    return currentSelectedAreaObj.isFree ? 0 : currentSelectedAreaObj.feeKobo;
  }, [placedOrderSnapshot, deliveryType, selectedArea, currentSelectedAreaObj]);

  const subtotalKobo = useMemo(() => {
    if (placedOrderSnapshot) return placedOrderSnapshot.subtotalKobo;
    return items.reduce(
      (acc, it) =>
        acc + Math.max(0, Number(it.priceKobo || 0)) * (Number(it.quantity) || 1),
      0
    );
  }, [placedOrderSnapshot, items]);

  const flashPromoSummary = useMemo(() => {
    if (placedOrderSnapshot || isCustomDeal || !activeFlashPromo || !activeFlashPromo.isAutomatic) {
      return { discountKobo: 0, freeShipping: false };
    }
    if (activeFlashPromo.expiresAt && new Date(activeFlashPromo.expiresAt).getTime() <= Date.now()) {
      return { discountKobo: 0, freeShipping: false };
    }
    const minOrder = activeFlashPromo.minOrderKobo ? Number(activeFlashPromo.minOrderKobo) : 0;
    if (minOrder > 0 && subtotalKobo < minOrder) {
      return { discountKobo: 0, freeShipping: false };
    }
    if (activeFlashPromo.type === "FREE_SHIPPING") {
      return { discountKobo: 0, freeShipping: true };
    }
    if (minOrder > 0 || activeFlashPromo.type === "FIXED_KOBO") {
      let eligible = 0;
      const targetCat = activeFlashPromo.appliesToCategory?.trim().toLowerCase() || "";
      const targetIds = activeFlashPromo.appliesToProductIds || [];
      const hasScope = Boolean(targetCat) || targetIds.length > 0;
      for (const it of items) {
        const line = Math.max(0, Number(it.priceKobo || 0)) * (Number(it.quantity) || 1);
        if (!hasScope) {
          eligible += line;
        } else {
          const catMatch = Boolean(targetCat) && (productCategoryById[it.productId] || "").trim().toLowerCase() === targetCat;
          const idMatch = targetIds.includes(it.productId);
          if (catMatch || idMatch) eligible += line;
        }
      }
      if (eligible <= 0) return { discountKobo: 0, freeShipping: false };
      const disc =
        activeFlashPromo.type === "PERCENT"
          ? Math.round((eligible * Math.min(100, Math.max(0, activeFlashPromo.value))) / 100)
          : Math.min(eligible, Math.max(0, activeFlashPromo.value));
      return { discountKobo: disc, freeShipping: false };
    }
    let flashDiscount = 0;
    for (const it of items) {
      const f = computeFlashSaleUnitPrice(
        it.priceKobo,
        productCategoryById[it.productId] ?? null,
        activeFlashPromo,
        it.productId
      );
      if (f.hasFlashDiscount) {
        flashDiscount += (f.originalKobo - f.effectiveKobo) * (Number(it.quantity) || 1);
      }
    }
    return { discountKobo: Math.min(subtotalKobo, flashDiscount), freeShipping: false };
  }, [placedOrderSnapshot, isCustomDeal, activeFlashPromo, items, productCategoryById, subtotalKobo]);

  const deliveryFeeKobo =
    !placedOrderSnapshot && (appliedPromo?.freeShipping || flashPromoSummary.freeShipping)
      ? 0
      : rawDeliveryFeeKobo;

  const discountKobo = useMemo(() => {
    if (placedOrderSnapshot) return placedOrderSnapshot.discountKobo;
    return Math.min(subtotalKobo, flashPromoSummary.discountKobo + (appliedPromo?.discountKobo || 0));
  }, [placedOrderSnapshot, flashPromoSummary.discountKobo, appliedPromo, subtotalKobo]);
  const discountedSubtotalKobo = Math.max(0, subtotalKobo - discountKobo);
  const discountFormatted = (discountKobo / 100).toLocaleString("en-NG");

  const validateAndApplyPromo = async (
    codeToApply: string,
    opts: { silent?: boolean; isAutomatic?: boolean } = {}
  ): Promise<boolean> => {
    const clean = codeToApply.trim().toUpperCase();
    if (!clean) {
      if (!opts.silent) setPromoError("Enter a promo code first.");
      return false;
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
            lineTotalKobo:
              Math.max(0, Number(it.priceKobo || 0)) * (Number(it.quantity) || 1),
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
          sessionStorage.setItem(
            `ondar_promo_${storeSlug.toLowerCase().trim()}`,
            data.code
          );
        } catch {
          // ignore
        }
        return true;
      } else if (!opts.silent) {
        setPromoError(data.error || "Invalid promo code.");
      }
      return false;
    } catch {
      if (!opts.silent) setPromoError("Could not verify promo code.");
      return false;
    } finally {
      setIsValidatingPromo(false);
    }
  };

  useEffect(() => {
    if (
      promoAutoChecked ||
      isCustomDeal ||
      placedOrderSnapshot ||
      subtotalKobo <= 0 ||
      appliedPromo
    ) {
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
      // ignore
    }

    if (candidateCode && candidateCode !== activeFlashPromo?.code) {
      validateAndApplyPromo(candidateCode, { silent: true }).then((ok) => {
        if (!ok) {
          try {
            sessionStorage.removeItem(`ondar_promo_${cleanSlug}`);
          } catch {
            // ignore
          }
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promoAutoChecked, isCustomDeal, placedOrderSnapshot, subtotalKobo, appliedPromo, storeSlug, activeFlashPromo]);

  useEffect(() => {
    if (appliedPromo?.code && !placedOrderSnapshot && !isCustomDeal && subtotalKobo > 0) {
      validateAndApplyPromo(appliedPromo.code, {
        silent: true,
        isAutomatic: appliedPromo.isAutomatic,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawDeliveryFeeKobo, deliveryType]);

  const processingFeeKobo = useMemo(() => {
    if (placedOrderSnapshot) return placedOrderSnapshot.processingFeeKobo;
    if (activePaymentMethod !== "paystack" || feeBearer !== "CUSTOMER") {
      return 0;
    }
    return Number(
      computePaystackProcessingFeeKobo(discountedSubtotalKobo + deliveryFeeKobo)
    );
  }, [
    placedOrderSnapshot,
    activePaymentMethod,
    feeBearer,
    discountedSubtotalKobo,
    deliveryFeeKobo,
  ]);

  const totalKobo = placedOrderSnapshot
    ? placedOrderSnapshot.totalKobo
    : discountedSubtotalKobo + deliveryFeeKobo + processingFeeKobo;
  const deliveryFeeFormatted = (deliveryFeeKobo / 100).toLocaleString("en-NG");
  const totalFormatted = (totalKobo / 100).toLocaleString("en-NG");

  const idempotencyKeyRef = useRef<string | null>(null);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    if (items.length === 0) {
      setFormError("Your bag is empty. Please add items before checking out.");
      return;
    }

    if (showContact && !fullName.trim()) {
      setFormError("Please enter your name.");
      document.getElementById("customer-fullname-input")?.focus();
      return;
    }

    const phoneValidation = showContact
      ? validateAndNormalizeCustomerPhone(phone)
      : { isValid: true, normalized: phone.trim() || "08000000000", error: null };
    if (showContact && !phoneValidation.isValid) {
      setFormError(phoneValidation.error || "Please enter a valid phone number.");
      document.getElementById("customer-phone-input")?.focus();
      return;
    }

    if (showEmail && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError("Please enter a valid email address, or leave it blank.");
      document.getElementById("customer-email-input")?.focus();
      return;
    }

    if (showAddress && deliveryType === "delivery" && !streetAddress.trim()) {
      setFormError("Please enter your delivery address.");
      document.getElementById("customer-address-input")?.focus();
      return;
    }

    setIsSubmitting(true);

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
          customerName: fullName.trim() || "DM Customer",
          customerPhone: phoneValidation.normalized || phone.trim() || "08000000000",
          customerEmail:
            email.trim() ||
            `${
              (phoneValidation.normalized || phone.trim() || "guest").replace(/\D/g, "") || "guest"
            }@orders.ondar.ng`,
          deliveryType,
          deliveryState: deliveryType === "delivery" ? selectedState : undefined,
          deliveryArea: deliveryType === "delivery" ? selectedArea : undefined,
          deliveryAddress:
            deliveryType === "delivery" ? streetAddress.trim() : undefined,
          deliveryInstructions: deliveryInstructions.trim() || undefined,
          deliveryFeeKobo,
          processingFeeKobo,
          paymentRoute:
            activePaymentMethod === "paystack" ? "PAYSTACK" : "BANK_TRANSFER",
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
          // ignore
        }

        setPlacedOrderSnapshot({
          items: items.map((it) => ({ ...it })),
          subtotalKobo:
            data.subtotalKobo !== undefined ? Number(data.subtotalKobo) : subtotalKobo,
          discountKobo:
            data.discountKobo !== undefined ? Number(data.discountKobo) : discountKobo,
          deliveryFeeKobo:
            data.deliveryFeeKobo !== undefined
              ? Number(data.deliveryFeeKobo)
              : deliveryFeeKobo,
          processingFeeKobo:
            data.processingFeeKobo !== undefined
              ? Number(data.processingFeeKobo)
              : processingFeeKobo,
          totalKobo:
            data.totalKobo !== undefined ? Number(data.totalKobo) : totalKobo,
        });
        setCreatedOrderId(data.orderId || null);
        setCreatedOrderNumber(data.orderNumber || 1048);
        setPublicToken(data.publicToken || "");
        if (data.bankDetails) {
          setBankDetails(data.bankDetails);
        }
        setSecondsRemaining(CONFIG.HOLD_HOURS * 3600);
        clearCart();
        idempotencyKeyRef.current = null;
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        const errData = await res.json().catch(() => ({}));
        setFormError(
          errData.error ||
            "Unable to place order. Please review your details and try again."
        );
      }
    } catch {
      Sentry.captureException(new Error("Checkout order placement network failure"));
      setFormError(
        "A network error occurred while placing your order. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const cleanWhatsapp = formatToWhatsappNumber(whatsappNumber || phoneNumber);

  const handleSendReceiptOnWhatsapp = () => {
    if (!cleanWhatsapp || typeof window === "undefined") return;
    const proofText = [
      `Hi ${businessName}, I just transferred ₦${totalFormatted} for Order #OND-${createdOrderNumber || 1048}.`,
      senderName.trim() ? `Sender Account Name: ${senderName.trim()}` : "",
      `Attaching my transfer receipt screenshot below.`,
    ]
      .filter(Boolean)
      .join("\n");
    window.open(
      `https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(proofText)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleMarkPaymentSent = async () => {
    if (!createdOrderId) {
      setFormError("Order session expired. Please refresh.");
      return;
    }
    setIsClaimingPayment(true);
    setFormError(null);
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
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setFormError(data.error || "Failed to update payment status.");
      }
    } catch {
      setFormError("Network error reporting payment.");
    } finally {
      setIsClaimingPayment(false);
    }
  };

  const handlePaystackPayNow = async () => {
    setIsInitializingPayment(true);
    setFormError(null);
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
        setFormError(data.error || "Unable to open Paystack payment. Please try again.");
      }
    } catch {
      setFormError("Network error connecting to Paystack gateway.");
    } finally {
      setIsInitializingPayment(false);
    }
  };

  const storeUrl = previewTemplate
    ? `/s/${storeSlug}?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}`;
  const cartUrl = previewTemplate
    ? `/s/${storeSlug}/cart?previewTemplate=${previewTemplate}`
    : `/s/${storeSlug}/cart`;
  const trackingPageUrl = publicToken
    ? previewTemplate
      ? `/s/${storeSlug}/order/${publicToken}?previewTemplate=${previewTemplate}`
      : `/s/${storeSlug}/order/${publicToken}`
    : null;

  const buyerFirstName = (fullName.trim().split(/\s+/)[0] || "Buyer").slice(0, 24);
  const phoneDigits = phone.replace(/\D/g, "");
  const maskedLast3 = phoneDigits.length >= 3 ? phoneDigits.slice(-3) : "000";

  return (
    <div className="min-h-screen bg-white antialiased text-neutral-950 flex flex-col justify-between">
      <div>
        <StorefrontHeader
          businessName={businessName}
          storeSlug={storeSlug}
          city={city}
          state={state}
          logoUrl={logoUrl}
          brandColor={brandColor}
          subtitle={tagline}
          previewTemplate={previewTemplate}
        />

        {createdOrderId && isPaymentSent ? (
          /* ================================================================ */
          /* SCREEN 5B: PAYMENT MARKED SENT & TRACKING                        */
          /* ================================================================ */
          <main className="max-w-md mx-auto px-4 pt-6 pb-12 space-y-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              <span>✓ Payment marked sent</span>
            </div>

            <div>
              <h1 className="text-xl font-bold text-neutral-950">
                Order #OND-{createdOrderNumber}
              </h1>
              <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                {businessName} has been notified to confirm your ₦{totalFormatted} transfer.
                {email.trim() ? ` Tracking code & link sent to ${email.trim()}.` : ""}
              </p>
            </div>

            {publicToken && createdOrderNumber && (
              <TrackingCodeCallout
                storeSlug={storeSlug}
                orderNumber={createdOrderNumber}
                publicToken={publicToken}
                previewTemplate={previewTemplate}
              />
            )}

            {placedOrderSnapshot && publicToken && createdOrderNumber && (
              <OfficialReceiptCard
                businessName={businessName}
                storeSlug={storeSlug}
                logoUrl={logoUrl}
                orderNumber={createdOrderNumber}
                publicToken={publicToken}
                orderDate={new Date().toLocaleDateString("en-NG", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
                customerName={fullName.trim()}
                customerPhone={phone.trim()}
                customerEmail={email.trim() || null}
                deliveryType={deliveryType}
                deliveryArea={selectedArea}
                deliveryAddress={streetAddress.trim()}
                paymentMethodLabel={hasPaystack ? "Paystack" : "Bank Transfer"}
                paymentStatusText="Payment Marked Sent — Awaiting Confirmation"
                paymentStatusTone="pending"
                items={placedOrderSnapshot.items.map((it) => ({
                  id: it.id,
                  name: it.variantTitle
                    ? `${it.productName} — ${it.variantTitle}`
                    : it.productName,
                  quantity: it.quantity,
                  priceKobo: String(it.priceKobo),
                  lineTotal: String(it.priceKobo * it.quantity),
                }))}
                subtotalKobo={String(placedOrderSnapshot.subtotalKobo)}
                discountKobo={String(placedOrderSnapshot.discountKobo)}
                promoCode={appliedPromo?.code || activeFlashPromo?.code || null}
                deliveryFeeKobo={String(placedOrderSnapshot.deliveryFeeKobo)}
                processingFeeKobo={String(placedOrderSnapshot.processingFeeKobo)}
                totalKobo={String(placedOrderSnapshot.totalKobo)}
              />
            )}

            {/* Clean Status Stepper */}
            <div className="rounded-2xl border border-neutral-200 p-4 space-y-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">
                  ✓
                </span>
                <span className="font-semibold text-neutral-900">
                  Order placed &amp; stock reserved
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold shrink-0">
                  2
                </span>
                <span className="font-semibold text-neutral-900">
                  Awaiting seller payment confirmation
                </span>
              </div>
              <div className="flex items-center gap-3 text-neutral-400">
                <span className="w-5 h-5 rounded-full border border-neutral-300 flex items-center justify-center shrink-0">
                  3
                </span>
                <span>Dispatched / Ready for pickup</span>
              </div>
            </div>

            {/* Masked Public Tracking Summary (Privacy-safe) */}
            <div className="rounded-2xl bg-[#FAF9F6] border border-neutral-200/80 p-4 space-y-1.5 text-xs text-neutral-600">
              <div className="font-semibold text-neutral-900">
                Buyer details (masked on public link)
              </div>
              <div>
                {buyerFirstName} · ***{maskedLast3} ·{" "}
                {deliveryType === "pickup"
                  ? `${city} Pickup`
                  : selectedArea || selectedState}
              </div>
            </div>

            <div className="space-y-2.5">
              {publicToken && (
                <button
                  type="button"
                  onClick={() => {
                    const { fullUrl } = getOrderTrackingUrl(storeSlug, publicToken);
                    navigator.clipboard?.writeText(fullUrl);
                    showToast("Tracking link copied!");
                  }}
                  style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                  className="w-full h-11 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Copy order tracking link
                </button>
              )}

              {cleanWhatsapp && (
                <button
                  type="button"
                  onClick={handleSendReceiptOnWhatsapp}
                  className="w-full h-11 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-bold text-neutral-800 cursor-pointer"
                >
                  Send receipt on WhatsApp
                </button>
              )}

              {trackingPageUrl ? (
                <Link
                  href={trackingPageUrl}
                  className="w-full h-11 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-bold text-neutral-800 flex items-center justify-center"
                >
                  View live order tracking
                </Link>
              ) : null}

              <Link
                href={storeUrl}
                className="w-full h-11 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-semibold text-neutral-600 flex items-center justify-center"
              >
                Back to {businessName}
              </Link>
            </div>
          </main>
        ) : createdOrderId ? (
          /* ================================================================ */
          /* SCREEN 5A: CLEAN BANK TRANSFER SCREEN                            */
          /* ================================================================ */
          <main className="max-w-md mx-auto px-4 pt-6 pb-12 space-y-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
              <span>⏱ Reserved for {countdownFormatted}</span>
            </div>

            <div>
              <h1 className="text-xl font-bold text-neutral-950">
                Transfer ₦{totalFormatted}
              </h1>
              <p className="text-xs text-neutral-500 mt-1">
                Order #OND-{createdOrderNumber} · Money goes directly to the seller&apos;s bank account.
              </p>
            </div>

            {activePaymentMethod === "paystack" ? (
              <div className="rounded-2xl border border-neutral-200 bg-[#FAF9F6] p-4 space-y-2 text-xs text-neutral-600">
                <div className="text-sm font-bold text-neutral-900">
                  Paystack Secure Checkout
                </div>
                <p>
                  Complete your ₦{totalFormatted} payment via Card, Transfer, or USSD. Settled directly to {businessName}.
                </p>
              </div>
            ) : bankDetails ? (
              /* Clean Bank Account Card */
              <div className="rounded-2xl border border-neutral-200 bg-[#FAF9F6] p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-neutral-500">Bank</div>
                    <div className="text-sm font-bold text-neutral-900">
                      {bankDetails.bankName}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-neutral-500">
                    #OND-{createdOrderNumber}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-neutral-200/70">
                  <div>
                    <div className="text-xs text-neutral-500">Account number</div>
                    <div className="text-lg font-extrabold tracking-wider text-neutral-950 tabular-nums select-all">
                      {bankDetails.accountNumber}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(bankDetails.accountNumber);
                      showToast(`Copied ${bankDetails.accountNumber}`);
                    }}
                    className="h-11 px-4 rounded-xl bg-white border border-neutral-300 hover:bg-neutral-50 text-xs font-bold text-neutral-900 cursor-pointer"
                  >
                    Copy
                  </button>
                </div>

                <div className="pt-2 border-t border-neutral-200/70">
                  <div className="text-xs text-neutral-500">Account name</div>
                  <div className="text-sm font-bold text-neutral-900">
                    {bankDetails.accountName}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-neutral-200 bg-[#FAF9F6] p-4 text-xs text-neutral-600">
                Bank details are being updated by {businessName}. Message the seller on WhatsApp below to complete your transfer for Order #OND-{createdOrderNumber}.
              </div>
            )}

            {activePaymentMethod === "bank_transfer" && bankDetails && (
              <div>
                <label
                  htmlFor="sender-name-input"
                  className="block text-xs font-semibold text-neutral-700 mb-1"
                >
                  Sender account name{" "}
                  <span className="font-normal text-neutral-500">(optional)</span>
                </label>
                <input
                  id="sender-name-input"
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="e.g. Chiamaka Okafor"
                  className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
                />
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {formError}
              </div>
            )}

            <div className="space-y-2.5">
              {activePaymentMethod === "paystack" ? (
                <button
                  type="button"
                  disabled={isInitializingPayment}
                  onClick={handlePaystackPayNow}
                  style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                  className="w-full h-13 py-3.5 rounded-2xl text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {isInitializingPayment
                    ? "Connecting to Paystack..."
                    : `Pay ₦${totalFormatted}`}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isClaimingPayment}
                  onClick={handleMarkPaymentSent}
                  style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                  className="w-full h-13 py-3.5 rounded-2xl text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {isClaimingPayment ? "Updating..." : "I have sent the payment"}
                </button>
              )}

              {cleanWhatsapp && (
                <button
                  type="button"
                  onClick={handleSendReceiptOnWhatsapp}
                  className="w-full h-11 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold cursor-pointer"
                >
                  Send receipt on WhatsApp
                </button>
              )}
            </div>
          </main>
        ) : customCheckout?.status === "EXPIRED" ? (
          <main className="max-w-xl mx-auto px-4 pt-8 pb-12">
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center space-y-3">
              <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <Clock className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-neutral-900">This offer has expired</h2>
              <p className="text-xs text-neutral-600 max-w-[280px] mx-auto leading-relaxed">
                Custom checkout links are valid for 24 hours. Message the seller for a fresh link.
              </p>
              {cleanWhatsapp && (
                <a
                  href={getWhatsappChatUrl(
                    cleanWhatsapp,
                    `Hi ${businessName}, my custom checkout link has expired. Could you generate a new link for me?`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full bg-[#25D366] text-white font-semibold text-xs"
                >
                  <WhatsAppIcon className="w-4 h-4 fill-white" />
                  <span>Message on WhatsApp</span>
                </a>
              )}
            </div>
          </main>
        ) : customCheckout?.status === "NOT_FOUND" ? (
          <main className="max-w-xl mx-auto px-4 pt-8 pb-12">
            <div className="bg-[#FAF9F6] border border-neutral-200 rounded-2xl p-6 text-center space-y-3">
              <div className="w-11 h-11 rounded-full bg-neutral-100 text-neutral-600 flex items-center justify-center mx-auto">
                <Info className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-neutral-900">Offer link not found</h2>
              <p className="text-xs text-neutral-600 max-w-[280px] mx-auto leading-relaxed">
                This custom checkout link may be invalid or no longer available.
              </p>
              <Link
                href={storeUrl}
                style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                className="inline-flex items-center justify-center h-11 px-5 rounded-full font-semibold text-xs"
              >
                Visit Storefront
              </Link>
            </div>
          </main>
        ) : customCheckout?.status === "USED" ? (
          <main className="max-w-xl mx-auto px-4 pt-8 pb-12">
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-center space-y-3">
              <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-neutral-900">Order already placed</h2>
              <p className="text-xs text-neutral-600 max-w-[280px] mx-auto leading-relaxed">
                This custom checkout offer has already been completed.
              </p>
              <Link
                href={storeUrl}
                style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                className="inline-flex items-center justify-center h-11 px-5 rounded-full font-semibold text-xs"
              >
                Visit Storefront
              </Link>
            </div>
          </main>
        ) : isBagEmpty ? (
          <main className="max-w-xl mx-auto px-4 pt-6 pb-12">
            <div className="py-16 px-6 rounded-2xl bg-white border border-dashed border-neutral-200 text-center space-y-3">
              <h1 className="text-sm font-bold text-neutral-950">Your bag is empty</h1>
              <p className="text-xs text-neutral-500 max-w-[260px] mx-auto leading-relaxed">
                Add items from {businessName} before checking out.
              </p>
              <Link
                href={storeUrl}
                style={{ backgroundColor: theme.accentHex, color: theme.accentTextHex }}
                className="inline-flex items-center justify-center h-11 px-5 rounded-full text-xs font-semibold"
              >
                Browse products
              </Link>
            </div>
          </main>
        ) : (
          /* ================================================================ */
          /* SCREEN 4: CLEAN SINGLE-COLUMN CHECKOUT                           */
          /* ================================================================ */
          <form
            onSubmit={handleSubmitOrder}
            className="max-w-xl mx-auto bg-white text-neutral-950 px-4 pt-4 pb-12 space-y-4"
          >
            <div className="flex items-center justify-between">
              <Link
                href={isCustomDeal ? storeUrl : cartUrl}
                className="h-11 pr-3 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-neutral-950"
              >
                <span>← {isCustomDeal ? "Back to shop" : "Back to bag"}</span>
              </Link>
              <h1 className="text-base font-bold text-neutral-950">Checkout</h1>
            </div>

            {/* Single Collapsible Order Summary (Collapsed by default, no duplicate summary) */}
            <div className="rounded-2xl border border-neutral-200 bg-[#FAF9F6] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowOrderSummary((v) => !v)}
                className="w-full h-12 px-4 flex items-center justify-between text-xs font-semibold text-neutral-800 cursor-pointer"
              >
                <span>
                  Order summary ({totalCount} {totalCount === 1 ? "item" : "items"})
                </span>
                <span className="flex items-center gap-1.5 text-sm font-extrabold text-neutral-950 tabular-nums">
                  {discountKobo > 0 && (
                    <span className="text-xs font-semibold text-neutral-400 line-through">
                      ₦{((totalKobo + discountKobo) / 100).toLocaleString("en-NG")}
                    </span>
                  )}
                  <span>₦{totalFormatted}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-neutral-500 transition-transform ${
                      showOrderSummary ? "rotate-180" : ""
                    }`}
                  />
                </span>
              </button>

              {showOrderSummary && (
                <div className="px-4 pb-3.5 pt-1 border-t border-neutral-200/70 space-y-1.5 text-xs">
                  {items.map((it) => {
                    const lineTotal = (
                      (Math.max(0, Number(it.priceKobo || 0)) *
                        (Number(it.quantity) || 1)) /
                      100
                    ).toLocaleString("en-NG");
                    return (
                      <div key={it.id} className="flex justify-between text-neutral-700">
                        <span className="truncate pr-3">
                          {it.quantity}× {it.productName}
                          {it.variantTitle &&
                          it.variantTitle !== "Standard" &&
                          it.variantTitle !== "Standard · Single option"
                            ? ` (${it.variantTitle})`
                            : ""}
                        </span>
                        <span className="tabular-nums font-medium shrink-0">
                          ₦{lineTotal}
                        </span>
                      </div>
                    );
                  })}

                  {flashPromoSummary.discountKobo > 0 && activeFlashPromo && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Flash sale ({activeFlashPromo.label})</span>
                      <span className="tabular-nums">
                        −₦{(flashPromoSummary.discountKobo / 100).toLocaleString("en-NG")}
                      </span>
                    </div>
                  )}

                  {appliedPromo && appliedPromo.discountKobo > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Promo ({appliedPromo.code})</span>
                      <span className="tabular-nums">
                        −₦{(appliedPromo.discountKobo / 100).toLocaleString("en-NG")}
                      </span>
                    </div>
                  )}

                  {placedOrderSnapshot && discountKobo > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Discount</span>
                      <span className="tabular-nums">−₦{discountFormatted}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-neutral-600">
                    <span>
                      {deliveryType === "pickup"
                        ? `Pickup (${city})`
                        : `Delivery${selectedArea ? ` (${selectedArea})` : ""}`}
                    </span>
                    <span className="tabular-nums">
                      {deliveryType === "pickup"
                        ? "Free"
                        : deliveryFeeKobo === 0
                        ? !hasRealRates
                          ? "Ask the seller"
                          : "Free"
                        : `₦${deliveryFeeFormatted}`}
                    </span>
                  </div>

                  {discountKobo > 0 && (
                    <div className="flex justify-between font-bold text-neutral-950 pt-1 border-t border-neutral-200/50">
                      <span>Total</span>
                      <span className="tabular-nums flex items-center gap-1.5">
                        <span className="text-neutral-400 font-medium line-through">
                          ₦{((totalKobo + discountKobo) / 100).toLocaleString("en-NG")}
                        </span>
                        <span>₦{totalFormatted}</span>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {isCustomDeal && (
              <div className="rounded-2xl border border-neutral-200 bg-[#FAF9F6] p-3.5 space-y-1 text-xs text-neutral-700">
                <p className="font-bold text-neutral-950">Custom agreed checkout</p>
                {customCheckout?.note ? (
                  <p>&ldquo;{customCheckout.note}&rdquo;</p>
                ) : (
                  <p>Agreed items and pricing prepared by {businessName}.</p>
                )}
              </div>
            )}

            {/* Delivery vs Pickup Toggle */}
            {showAddress && isDeliveryAvailable && isPickupAvailable && (
              <div className="grid grid-cols-2 p-1 rounded-xl bg-neutral-100 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setDeliveryType("delivery")}
                  className={`h-10 rounded-lg cursor-pointer transition-colors ${
                    deliveryType === "delivery"
                      ? "bg-white text-neutral-950 shadow-xs"
                      : "text-neutral-600"
                  }`}
                >
                  Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryType("pickup")}
                  className={`h-10 rounded-lg cursor-pointer transition-colors ${
                    deliveryType === "pickup"
                      ? "bg-white text-neutral-950 shadow-xs"
                      : "text-neutral-600"
                  }`}
                >
                  Store Pickup (Free)
                </button>
              </div>
            )}

            {/* Clean Uniform White Form Inputs */}
            <div className="space-y-3">
              {showContact && (
                <>
                  <div>
                    <label
                      htmlFor="customer-fullname-input"
                      className="block text-xs font-semibold text-neutral-700 mb-1"
                    >
                      Your name
                    </label>
                    <input
                      id="customer-fullname-input"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="e.g. Chiamaka Okafor"
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="customer-phone-input"
                      className="block text-xs font-semibold text-neutral-700 mb-1"
                    >
                      WhatsApp phone number
                    </label>
                    <input
                      id="customer-phone-input"
                      type="tel"
                      inputMode="tel"
                      required
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="0803 000 0000"
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
                    />
                  </div>
                </>
              )}

              {showEmail && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="customer-email-input"
                      className="block text-xs font-semibold text-neutral-700"
                    >
                      Email{" "}
                      <span className="font-normal text-neutral-500">
                        (to send your tracking code &amp; order updates)
                      </span>
                    </label>
                    <span className="text-[11px] text-[#008751] font-semibold">
                      Recommended
                    </span>
                  </div>
                  <input
                    id="customer-email-input"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="you@example.com"
                    className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
                  />
                </div>
              )}

              {showAddress && (deliveryType === "delivery" ? (
                <>
                  {availableStates.length > 1 && (
                    <div>
                      <label
                        htmlFor="customer-state-select"
                        className="block text-xs font-semibold text-neutral-700 mb-1"
                      >
                        Delivery state
                      </label>
                      <select
                        id="customer-state-select"
                        value={selectedState}
                        onChange={(e) => {
                          setSelectedState(e.target.value);
                          setSelectedArea(null);
                        }}
                        className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 focus:outline-none focus:border-neutral-900"
                      >
                        {availableStates.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="customer-area-select"
                      className="block text-xs font-semibold text-neutral-700 mb-1"
                    >
                      Delivery area
                    </label>
                    <select
                      id="customer-area-select"
                      value={selectedArea || ""}
                      onChange={(e) => setSelectedArea(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 focus:outline-none focus:border-neutral-900"
                    >
                      {deliveryAreaOptions.map((opt) => {
                        const feeLabel = opt.isFree
                          ? "Free"
                          : opt.feeKobo > 0
                          ? `₦${opt.feeNaira.toLocaleString("en-NG")}`
                          : !hasRealRates
                          ? "Ask the seller"
                          : "Free";
                        return (
                          <option key={opt.name} value={opt.name}>
                            {opt.name} — {feeLabel}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="customer-address-input"
                      className="block text-xs font-semibold text-neutral-700 mb-1"
                    >
                      Delivery address
                    </label>
                    <input
                      id="customer-address-input"
                      type="text"
                      required
                      value={streetAddress}
                      onChange={(e) => {
                        setStreetAddress(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="House number, street, landmark"
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="customer-delivery-note-input"
                      className="block text-xs font-semibold text-neutral-700 mb-1"
                    >
                      Delivery note{" "}
                      <span className="font-normal text-neutral-500">(optional)</span>
                    </label>
                    <input
                      id="customer-delivery-note-input"
                      type="text"
                      value={deliveryInstructions}
                      onChange={(e) => setDeliveryInstructions(e.target.value)}
                      placeholder="Gate code, call on arrival, preferred time..."
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
                    />
                  </div>
                </>
              ) : (
                <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 text-xs text-neutral-600">
                  <strong className="text-neutral-900">Pickup location:</strong>{" "}
                  {city}
                  {state && state.toLowerCase() !== city.toLowerCase()
                    ? `, ${state}`
                    : ""}
                  . Exact address shared once payment is confirmed.
                </div>
              ))}
            </div>

            {/* Separate Collapsed Promo / Order Note Row */}
            <div className="border-t border-neutral-100 pt-2">
              <button
                type="button"
                onClick={() => setShowNoteOrPromo((v) => !v)}
                className="h-11 text-xs font-semibold text-neutral-700 hover:text-neutral-950 flex items-center gap-1 cursor-pointer"
              >
                <span>{showNoteOrPromo ? "−" : "+"} Add note or promo code</span>
                {appliedPromo && (
                  <span className="ml-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                    {appliedPromo.code}
                  </span>
                )}
              </button>

              {showNoteOrPromo && (
                <div className="mt-2 space-y-2.5">
                  {!isCustomDeal && (
                    <div>
                      {appliedPromo ? (
                        <div className="flex items-center justify-between px-3.5 h-11 rounded-xl bg-[#FAF9F6] border border-neutral-200 text-xs">
                          <div>
                            <span className="font-bold text-neutral-950">
                              {appliedPromo.code}
                            </span>
                            <span className="text-neutral-500 ml-1.5">
                              ({appliedPromo.label})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedPromo(null);
                              setPromoError(null);
                              try {
                                sessionStorage.removeItem(
                                  `ondar_promo_${storeSlug.toLowerCase().trim()}`
                                );
                              } catch {
                                // ignore
                              }
                            }}
                            className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={promoInput}
                            onChange={(e) => {
                              setPromoInput(e.target.value.toUpperCase());
                              if (promoError) setPromoError(null);
                            }}
                            placeholder="Enter promo code"
                            className="flex-1 h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-xs font-semibold text-neutral-950 placeholder:text-neutral-400 uppercase focus:outline-none focus:border-neutral-900"
                          />
                          <button
                            type="button"
                            disabled={isValidatingPromo || !promoInput.trim()}
                            onClick={() =>
                              validateAndApplyPromo(promoInput, { silent: false })
                            }
                            className="h-11 px-4 rounded-xl border border-neutral-300 bg-neutral-50 hover:bg-neutral-100 disabled:opacity-40 text-xs font-bold text-neutral-900 cursor-pointer"
                          >
                            {isValidatingPromo ? "..." : "Apply"}
                          </button>
                        </div>
                      )}
                      {promoError && (
                        <p className="text-xs text-red-600 font-semibold mt-1">
                          {promoError}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <input
                      type="text"
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder={`Order note for ${businessName} (optional)`}
                      className="w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-white text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-900"
                    />
                  </div>
                </div>
              )}
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {formError}
              </div>
            )}

            {/* Clear Total & Primary CTA */}
            <div className="pt-2 space-y-2">
              <button
                type="submit"
                disabled={isSubmitting}
                style={
                  !isSubmitting
                    ? { backgroundColor: theme.accentHex, color: theme.accentTextHex }
                    : undefined
                }
                className="w-full h-13 py-3.5 rounded-2xl text-sm font-bold cursor-pointer shadow-md disabled:bg-neutral-300 disabled:text-neutral-500 disabled:cursor-not-allowed transition-opacity hover:opacity-95 flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  "Placing order..."
                ) : (
                  <>
                    {discountKobo > 0 && (
                      <span className="line-through opacity-70 font-semibold tabular-nums">
                        ₦{((totalKobo + discountKobo) / 100).toLocaleString("en-NG")}
                      </span>
                    )}
                    <span>
                      {activePaymentMethod === "paystack"
                        ? `Pay ₦${totalFormatted}`
                        : `Pay ₦${totalFormatted} by bank transfer`}
                    </span>
                  </>
                )}
              </button>
              <p className="text-center text-xs text-neutral-500">
                Reserves your items for {CONFIG.HOLD_HOURS} hours · Pay directly to{" "}
                {businessName}
              </p>
            </div>
          </form>
        )}
      </div>

      {/* Show Floating WhatsApp on tracking screen (hidden on checkout & transfer per HTML spec) */}
      {createdOrderId && isPaymentSent && (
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
