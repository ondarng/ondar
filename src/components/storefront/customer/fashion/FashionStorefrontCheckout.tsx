"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { CONFIG } from "@/lib/config";
import { CartProvider, useCart } from "@/context/StorefrontCartContext";
import { computePaystackProcessingFeeKobo } from "@/lib/fees";
import { computeFlashSaleUnitPrice, type PublicFlashPromo } from "@/lib/flashSalePrice";
import { resolveStorefrontAccent } from "@/lib/storefrontTheme";
import { OfficialReceiptCard } from "@/components/receipts/OfficialReceiptCard";
import { TrackingCodeCallout } from "@/components/receipts/TrackingCodeCallout";
import {
  formatNigerianInputSubscriber,
  formatToWhatsappNumber,
  validateAndNormalizeCustomerPhone,
} from "@/lib/phone";
import type { ShippingStateRate } from "@/lib/shipping";
import { getOrderTrackingUrl } from "@/lib/urls";
import { StorefrontFloatingWhatsapp } from "../../StorefrontFloatingWhatsapp";
import {
  ChooseDeliveryAreaModal,
  type DeliveryAreaOption,
} from "../ChooseDeliveryAreaModal";
import type {
  CustomCheckoutData,
  DirectCheckoutItem,
} from "../StorefrontCheckoutClient";
import {
  FASHION_EDITORIAL_FONT,
  FashionFooter,
  FashionHeader,
  FashionPolicyModal,
  buildFashionHref,
} from "./FashionShell";

export interface FashionStorefrontCheckoutProps {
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

export function FashionStorefrontCheckout(props: FashionStorefrontCheckoutProps) {
  return (
    <CartProvider storeSlug={props.storeSlug}>
      <FashionCheckoutInner {...props} />
    </CartProvider>
  );
}

function FashionCheckoutInner({
  businessName,
  storeSlug,
  logoUrl,
  brandColor,
  city = "Lagos",
  state = "Lagos",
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
  previewTemplate,
  activeFlashPromo = null,
  productCategoryById = {},
}: FashionStorefrontCheckoutProps) {
  const {
    items: cartItems,
    clearCart,
    isLoaded,
    addItem,
  } = useCart();

  const [policyOpen, setPolicyOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const theme = resolveStorefrontAccent(brandColor);
  const hasCustomAccent = Boolean(brandColor && brandColor.trim());

  const isCustomDeal = Boolean(
    customCheckout?.status === "ACTIVE" && customCheckout.items.length > 0
  );
  const isBrokenCustomDeal = Boolean(
    customCheckout && customCheckout.status !== "ACTIVE"
  );

  // Order submission & post-order states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<number | null>(null);
  const [publicToken, setPublicToken] = useState("");
  const [senderName, setSenderName] = useState("");
  const [bankDetails, setBankDetails] = useState(initialBankDetails);
  const [isPaymentSent, setIsPaymentSent] = useState(false);
  const [isClaimingPayment, setIsClaimingPayment] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Promo code state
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
        id: it.variantId ? `${it.productId}-${it.variantId}` : `${it.productId}-${idx}`,
        productId: it.productId,
        variantId: it.variantId,
        productName: it.name,
        productSlug: it.slug || "product",
        imageUrl: it.imageUrl || "/sample-product.png",
        priceKobo: Math.max(0, Number(it.priceKobo || 0)),
        variantTitle: "Agreed price",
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
          variantTitle: directItem.variantTitle,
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
  }, [placedOrderSnapshot, isCustomDeal, customCheckout, directItem, cartItems]);

  const hasRealRates = shippingRates && shippingRates.length > 0;
  const isPickupAvailable = Boolean(pickupEnabled);
  const isDeliveryAvailable = hasRealRates || deliveryEnabled || !isPickupAvailable;

  const customFormCfg = isCustomDeal ? customCheckout?.customerConfig || null : null;
  const showContact = customFormCfg?.showContact !== false;
  const showEmail = customFormCfg?.showEmail !== false;
  const showAddress = customFormCfg?.showAddress !== false;

  // Customer fields
  const [fullName, setFullName] = useState(customFormCfg?.prefillName || "");
  const [phone, setPhone] = useState(customFormCfg?.prefillPhone || "");
  const [email, setEmail] = useState(customFormCfg?.prefillEmail || "");
  const [streetAddress, setStreetAddress] = useState(customFormCfg?.prefillAddress || "");
  const [orderNote, setOrderNote] = useState("");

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
  const [isAreaModalOpen, setIsAreaModalOpen] = useState(false);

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
        deliveryName: "Confirmed with seller",
        feeKobo: 0,
        feeNaira: 0,
        isFree: false,
        estimatedDelivery: "Confirmed on WhatsApp",
        isFallback: false,
      },
      {
        name: `Other areas in ${localState}`,
        deliveryName: "Confirmed with seller",
        feeKobo: 0,
        feeNaira: 0,
        isFree: false,
        estimatedDelivery: "Confirmed on WhatsApp",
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

  // Autofill returning buyer profile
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

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 1800);
  };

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

  const activePaymentMethod: "paystack" | "bank_transfer" = hasPaystack
    ? "paystack"
    : "bank_transfer";

  const processingFeeKobo = useMemo(() => {
    if (placedOrderSnapshot) return placedOrderSnapshot.processingFeeKobo;
    if (activePaymentMethod !== "paystack" || feeBearer !== "CUSTOMER") return 0;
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

  const formatNairaFromKobo = (kobo: number) =>
    Math.max(0, Math.round(kobo / 100)).toLocaleString("en-NG");

  // Promo validation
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

  const idempotencyKeyRef = useRef<string | null>(null);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    if (items.length === 0) {
      setFormError("Your bag is empty.");
      return;
    }
    if (showContact && !fullName.trim()) {
      setFormError("Please enter your full name.");
      return;
    }
    const phoneCheck = showContact
      ? validateAndNormalizeCustomerPhone(phone)
      : { isValid: true, normalized: phone.trim() || "08000000000", error: null };
    if (showContact && !phoneCheck.isValid) {
      setFormError(phoneCheck.error || "Please enter a valid phone number.");
      return;
    }
    if (showEmail && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError("Please enter a valid email address, or leave it blank.");
      return;
    }
    if (showAddress && deliveryType === "delivery" && !streetAddress.trim()) {
      setFormError("Please enter your delivery address.");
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
          customerPhone: phoneCheck.normalized || phone.trim() || "08000000000",
          customerEmail:
            email.trim() ||
            `${
              (phoneCheck.normalized || phone.trim() || "guest").replace(/\D/g, "") || "guest"
            }@orders.ondar.ng`,
          deliveryType,
          deliveryState: deliveryType === "delivery" ? selectedState : undefined,
          deliveryArea: deliveryType === "delivery" ? selectedArea : undefined,
          deliveryAddress:
            deliveryType === "delivery" ? streetAddress.trim() : undefined,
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
        setCreatedOrderNumber(data.orderNumber || 1001);
        setPublicToken(data.publicToken || "");
        if (data.bankDetails) {
          setBankDetails(data.bankDetails);
        }
        clearCart();
        idempotencyKeyRef.current = null;
        window.scrollTo({ top: 0, behavior: "smooth" });
        showToast(`Order placed · Items reserved for ${CONFIG.HOLD_HOURS} hours`);
      } else {
        const errData = await res.json().catch(() => ({}));
        setFormError(
          errData.error ||
            "Unable to place order. Please review your details and try again."
        );
      }
    } catch {
      Sentry.captureException(new Error("Fashion checkout order placement network failure"));
      setFormError(
        "A network error occurred while placing your order. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const cleanWhatsapp = formatToWhatsappNumber(whatsappNumber || phoneNumber);

  const handleMarkPaymentSent = async () => {
    if (!createdOrderId) return;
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
        showToast("Transfer noted · Merchant notified");
        if (cleanWhatsapp && typeof window !== "undefined") {
          const proofText = [
            `Hi ${businessName}, I just transferred ₦${formatNairaFromKobo(totalKobo)} for Order #OND-${createdOrderNumber || 1001}.`,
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
        }
      } else {
        setFormError(data.error || "Failed to update payment status.");
      }
    } catch {
      setFormError("Network error reporting payment.");
    } finally {
      setIsClaimingPayment(false);
    }
  };

  const storeHref = buildFashionHref(`/s/${storeSlug}`, previewTemplate);
  const bagHref = buildFashionHref(`/s/${storeSlug}/cart`, previewTemplate);
  const liveTrackingHref = publicToken
    ? buildFashionHref(`/s/${storeSlug}/order/${publicToken}`, previewTemplate)
    : null;

  const isBagEmpty =
    isLoaded && !isCustomDeal && !createdOrderId && items.length === 0;

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-neutral-950 antialiased flex flex-col justify-between">
      <div>
        <FashionHeader
          businessName={businessName}
          storeSlug={storeSlug}
          previewTemplate={previewTemplate}
          brandColor={hasCustomAccent ? theme.accentHex : undefined}
        />

        {isBrokenCustomDeal ? (
          <main className="max-w-lg mx-auto px-4 sm:px-6 pt-8 pb-16">
            <div className="rounded-xl border border-neutral-200 bg-white p-6 text-center space-y-3">
              <span className="px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-700 text-[10px] font-bold uppercase tracking-wider">
                {customCheckout?.status === "USED"
                  ? "Link Already Used"
                  : "Custom Link Expired"}
              </span>
              <h1 style={FASHION_EDITORIAL_FONT} className="text-xl text-neutral-950">
                This custom checkout link is no longer active
              </h1>
              <p className="text-xs text-neutral-500">
                Browse the latest pieces from {businessName} or message the seller on WhatsApp for a fresh link.
              </p>
              <Link
                href={storeHref}
                className="inline-flex items-center justify-center px-5 h-11 rounded-lg bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider"
              >
                Explore collection
              </Link>
            </div>
          </main>
        ) : createdOrderId ? (
          /* ================================================================ */
          /* POST-ORDER CONFIRMATION: BANK TRANSFER & LIVE ORDER TRACKING     */
          /* ================================================================ */
          <main className="max-w-xl mx-auto px-4 sm:px-6 pt-5 pb-16 space-y-4">
            <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    isPaymentSent
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {isPaymentSent
                    ? "Payment Submitted"
                    : `Reserved · ${CONFIG.HOLD_HOURS}h Hold`}
                </span>
                <span className="text-xs font-mono font-bold text-neutral-700">
                  #OND-{createdOrderNumber}
                </span>
              </div>

              <div>
                <h1 style={FASHION_EDITORIAL_FONT} className="text-xl text-neutral-950">
                  {isPaymentSent
                    ? "Thank you! We are confirming your transfer."
                    : "Complete your bank transfer"}
                </h1>
                <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
                  {isPaymentSent
                    ? `${businessName} will verify your transfer and update your live tracking status.`
                    : `Transfer the exact amount below within ${CONFIG.HOLD_HOURS} hours to lock your items.`}
                </p>
              </div>

              {bankDetails ? (
                <div className="rounded-lg bg-[#F7F4EF] p-4 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Bank</span>
                    <span className="font-semibold text-neutral-950">
                      {bankDetails.bankName}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-neutral-500">Account Number</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-neutral-950 select-all">
                        {bankDetails.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(bankDetails.accountNumber);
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
                      {bankDetails.accountName}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-neutral-200">
                    <span className="text-neutral-700 font-semibold">
                      Amount to Pay
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm tabular-nums text-neutral-950">
                        ₦{formatNairaFromKobo(totalKobo)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(
                            String(Math.round(totalKobo / 100))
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
              ) : (
                <div className="rounded-lg bg-[#F7F4EF] p-4 text-xs text-neutral-700">
                  Order reserved (#OND-{createdOrderNumber}). Message {businessName} on WhatsApp to receive bank transfer details for ₦{formatNairaFromKobo(totalKobo)}.
                </div>
              )}

              {!isPaymentSent && bankDetails && (
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Sender bank account name (optional)"
                  className="w-full h-10 px-3 rounded-lg border border-neutral-300 bg-white text-xs text-neutral-950 outline-none focus:border-neutral-950"
                />
              )}

              {formError && (
                <p className="text-xs text-red-700 font-semibold">{formError}</p>
              )}

              {!isPaymentSent ? (
                <button
                  type="button"
                  disabled={isClaimingPayment}
                  onClick={handleMarkPaymentSent}
                  className="w-full h-12 rounded-lg bg-neutral-950 hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  {isClaimingPayment ? "Updating..." : "I have sent the transfer"}
                </button>
              ) : (
                <Link
                  href={storeHref}
                  className="w-full h-12 rounded-lg border border-neutral-950 text-neutral-950 text-xs font-bold uppercase tracking-wider flex items-center justify-center hover:bg-neutral-50 transition-colors"
                >
                  Back to storefront
                </Link>
              )}
            </div>

            {/* Post-Order Live Tracking Card (shown strictly after order is placed) */}
            {publicToken && createdOrderNumber && (
              <TrackingCodeCallout
                storeSlug={storeSlug}
                orderNumber={createdOrderNumber}
                publicToken={publicToken}
                previewTemplate={previewTemplate}
              />
            )}

            {isPaymentSent && placedOrderSnapshot && publicToken && createdOrderNumber && (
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
                isFashion
              />
            )}

            {liveTrackingHref && (
              <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Live Order Tracking
                  </span>
                  <span className="text-[11px] font-mono text-neutral-500">
                    #OND-{createdOrderNumber}
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2 h-2 rounded-full bg-neutral-950 shrink-0" />
                    <span className="font-semibold text-neutral-950">
                      Order placed &amp; items reserved
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isPaymentSent ? "bg-neutral-950" : "bg-neutral-300"
                      }`}
                    />
                    <span
                      className={
                        isPaymentSent
                          ? "font-semibold text-neutral-950"
                          : "text-neutral-400"
                      }
                    >
                      Transfer reported · Awaiting merchant confirmation
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-2 h-2 rounded-full bg-neutral-300 shrink-0" />
                    <span className="text-neutral-400">
                      {deliveryType === "pickup"
                        ? "Ready for pickup"
                        : "Dispatched for delivery"}
                    </span>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <Link
                    href={liveTrackingHref}
                    className="font-bold text-neutral-950 underline hover:opacity-80"
                  >
                    Open live tracking page →
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      const { fullUrl } = getOrderTrackingUrl(storeSlug, publicToken);
                      navigator.clipboard?.writeText(fullUrl);
                      showToast("Tracking link copied");
                    }}
                    className="text-[11px] font-semibold text-neutral-600 hover:text-neutral-950 cursor-pointer"
                  >
                    Copy tracking link
                  </button>
                </div>
              </div>
            )}
          </main>
        ) : isBagEmpty ? (
          <main className="max-w-lg mx-auto px-4 sm:px-6 pt-8 pb-16">
            <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center space-y-3">
              <h1 style={FASHION_EDITORIAL_FONT} className="text-xl text-neutral-950">
                Your bag is empty
              </h1>
              <p className="text-xs text-neutral-500">
                Add pieces from the collection before proceeding to checkout.
              </p>
              <Link
                href={storeHref}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider"
              >
                Explore collection
              </Link>
            </div>
          </main>
        ) : (
          /* ================================================================ */
          /* FASHION EDITORIAL CHECKOUT FORM                                  */
          /* ================================================================ */
          <form
            onSubmit={handleSubmitOrder}
            className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 pb-16 sm:py-6 sm:grid sm:grid-cols-12 sm:gap-6 space-y-5 sm:space-y-0"
          >
            <div className="sm:col-span-7 space-y-4">
              <Link
                href={isCustomDeal ? storeHref : bagHref}
                className="inline-flex items-center text-xs font-semibold text-neutral-600 hover:text-neutral-950"
              >
                ← {isCustomDeal ? "Back to store" : "Back to bag"}
              </Link>

              <div className="flex items-baseline justify-between gap-2">
                <h1 style={FASHION_EDITORIAL_FONT} className="text-2xl text-neutral-950">
                  Checkout
                </h1>
                {isCustomDeal && (
                  <span className="px-2 py-0.5 rounded bg-[#F7F4EF] border border-neutral-200 text-[10px] font-bold uppercase tracking-wider text-neutral-800">
                    Custom Agreed Offer
                  </span>
                )}
              </div>

              {isCustomDeal && customCheckout?.note && (
                <div className="rounded-xl border border-neutral-200 bg-[#F7F4EF] p-3.5 text-xs text-neutral-700">
                  <strong className="text-neutral-950">Note from {businessName}:</strong>{" "}
                  {customCheckout.note}
                </div>
              )}

              <div className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  {showContact || showEmail || showAddress ? "Contact & Delivery" : "Order Note"}
                </div>

                {showContact && (
                  <>
                    <input
                      id="customer-fullname-input"
                      type="text"
                      required
                      placeholder="Full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-neutral-300 bg-white text-xs text-neutral-950 placeholder:text-neutral-400 outline-none focus:border-neutral-950"
                    />

                    <input
                      id="customer-phone-input"
                      type="tel"
                      required
                      placeholder="WhatsApp / Phone number (e.g. 0803...)"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-neutral-300 bg-white text-xs text-neutral-950 placeholder:text-neutral-400 outline-none focus:border-neutral-950"
                    />
                  </>
                )}

                {showEmail && (
                  <input
                    id="customer-email-input"
                    type="email"
                    placeholder="Email (recommended — for tracking code)"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-neutral-300 bg-white text-xs text-neutral-950 placeholder:text-neutral-400 outline-none focus:border-neutral-950"
                  />
                )}

                {/* Delivery Method Cards */}
                {showAddress && (
                <div className="pt-1 space-y-2">
                  <div className="text-[11px] font-semibold text-neutral-600">
                    Delivery method
                  </div>

                  {isDeliveryAvailable && isPickupAvailable && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeliveryType("delivery")}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                          deliveryType === "delivery"
                            ? "border-neutral-950 bg-neutral-950 text-white"
                            : "border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400"
                        }`}
                      >
                        <div className="text-[11px] font-bold">Delivery</div>
                        <div className="text-[10px] opacity-80">
                          {currentSelectedAreaObj
                            ? currentSelectedAreaObj.isFree
                              ? "Free"
                              : currentSelectedAreaObj.feeKobo > 0
                              ? `₦${formatNairaFromKobo(currentSelectedAreaObj.feeKobo)}`
                              : "Select zone"
                            : "Dispatch"}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryType("pickup")}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                          deliveryType === "pickup"
                            ? "border-neutral-950 bg-neutral-950 text-white"
                            : "border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400"
                        }`}
                      >
                        <div className="text-[11px] font-bold">{city} Pickup</div>
                        <div className="text-[10px] opacity-80">Free</div>
                      </button>
                    </div>
                  )}

                  {deliveryType === "delivery" && (
                    <div className="space-y-2">
                      {availableStates.length <= 1 &&
                      deliveryAreaOptions.length > 0 &&
                      deliveryAreaOptions.length <= 3 ? (
                        <div
                          className={`grid gap-2 ${
                            deliveryAreaOptions.length === 1
                              ? "grid-cols-1"
                              : deliveryAreaOptions.length === 2
                              ? "grid-cols-2"
                              : "grid-cols-3"
                          }`}
                        >
                          {deliveryAreaOptions.map((opt) => {
                            const active =
                              selectedArea?.toLowerCase() === opt.name.toLowerCase();
                            return (
                              <button
                                key={opt.name}
                                type="button"
                                onClick={() => setSelectedArea(opt.name)}
                                className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                                  active
                                    ? "border-neutral-950 bg-neutral-950 text-white"
                                    : "border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400"
                                }`}
                              >
                                <div className="text-[11px] font-bold truncate">
                                  {opt.name}
                                </div>
                                <div className="text-[10px] opacity-80">
                                  {opt.isFree
                                    ? "Free"
                                    : opt.feeKobo > 0
                                    ? `₦${formatNairaFromKobo(opt.feeKobo)}`
                                    : !hasRealRates
                                    ? "Confirm fee"
                                    : "Free"}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsAreaModalOpen(true)}
                          className="w-full h-11 px-3 rounded-lg border border-neutral-300 bg-white text-xs text-neutral-950 flex items-center justify-between cursor-pointer hover:border-neutral-950"
                        >
                          <span className="truncate">
                            {selectedArea
                              ? `${selectedArea}, ${selectedState}`
                              : `Choose delivery zone in ${selectedState}`}
                          </span>
                          <span className="font-bold underline shrink-0 ml-2">
                            {currentSelectedAreaObj
                              ? currentSelectedAreaObj.isFree
                                ? "Free"
                                : currentSelectedAreaObj.feeKobo > 0
                                ? `₦${formatNairaFromKobo(currentSelectedAreaObj.feeKobo)}`
                                : "Change"
                              : "Select"}
                          </span>
                        </button>
                      )}

                      <textarea
                        id="customer-address-input"
                        rows={2}
                        required
                        placeholder="Delivery address & landmark"
                        value={streetAddress}
                        onChange={(e) => setStreetAddress(e.target.value)}
                        className="w-full p-3 rounded-lg border border-neutral-300 bg-white text-xs text-neutral-950 placeholder:text-neutral-400 outline-none focus:border-neutral-950 resize-none"
                      />
                    </div>
                  )}

                  {deliveryType === "pickup" && (
                    <div className="rounded-lg bg-[#F7F4EF] p-3 text-xs text-neutral-700">
                      Store pickup in <strong className="text-neutral-950">{city}, {state}</strong>. Exact pickup address is shared once payment is confirmed.
                    </div>
                  )}
                </div>
                )}

                <input
                  type="text"
                  placeholder="Order note (optional, e.g. length or gift note)"
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-neutral-200 bg-white text-xs text-neutral-950 placeholder:text-neutral-400 outline-none focus:border-neutral-950"
                />
              </div>
            </div>

            {/* Right: Order Summary + Promo + Submit */}
            <div className="sm:col-span-5 sm:pt-9 space-y-4">
              <div className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Order Summary
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {items.map((it) => (
                    <div
                      key={it.id}
                      className="flex items-start justify-between gap-2 text-xs"
                    >
                      <span className="text-neutral-700 leading-snug">
                        {it.quantity}× {it.productName}
                        {it.variantTitle &&
                        it.variantTitle !== "Standard" &&
                        it.variantTitle !== "Standard · Single option"
                          ? ` (${it.variantTitle})`
                          : ""}
                      </span>
                      <span className="font-semibold tabular-nums shrink-0 text-neutral-950">
                        ₦{formatNairaFromKobo(it.priceKobo * it.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {!isCustomDeal && (
                  <div className="pt-2 border-t border-neutral-100 space-y-1.5">
                    {appliedPromo ? (
                      <div className="flex items-center justify-between rounded-lg bg-[#F7F4EF] px-3 py-2 text-xs">
                        <span className="font-semibold text-neutral-950">
                          {appliedPromo.code} · {appliedPromo.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedPromo(null);
                            try {
                              sessionStorage.removeItem(
                                `ondar_promo_${storeSlug.toLowerCase().trim()}`
                              );
                            } catch {
                              // ignore
                            }
                          }}
                          className="text-[11px] font-bold text-neutral-600 hover:text-neutral-950 underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Promo code"
                          value={promoInput}
                          onChange={(e) => {
                            setPromoInput(e.target.value.toUpperCase());
                            if (promoError) setPromoError(null);
                          }}
                          className="flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-neutral-300 bg-white text-xs text-neutral-950 placeholder:text-neutral-400 outline-none focus:border-neutral-950"
                        />
                        <button
                          type="button"
                          disabled={isValidatingPromo || !promoInput.trim()}
                          onClick={() =>
                            validateAndApplyPromo(promoInput, { silent: false })
                          }
                          className="px-3 h-9 rounded-lg border border-neutral-950 text-xs font-bold text-neutral-950 disabled:opacity-40 cursor-pointer hover:bg-neutral-50"
                        >
                          {isValidatingPromo ? "..." : "Apply"}
                        </button>
                      </div>
                    )}
                    {promoError && (
                      <p className="text-[11px] text-red-700 font-medium">
                        {promoError}
                      </p>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-neutral-100 space-y-1.5 text-xs">
                  <div className="flex justify-between text-neutral-600">
                    <span>Subtotal</span>
                    <span className="tabular-nums">
                      ₦{formatNairaFromKobo(subtotalKobo)}
                    </span>
                  </div>

                  {flashPromoSummary.discountKobo > 0 && activeFlashPromo && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Flash sale ({activeFlashPromo.label})</span>
                      <span className="tabular-nums">
                        −₦{formatNairaFromKobo(flashPromoSummary.discountKobo)}
                      </span>
                    </div>
                  )}

                  {appliedPromo && appliedPromo.discountKobo > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Discount ({appliedPromo.code})</span>
                      <span className="tabular-nums">
                        −₦{formatNairaFromKobo(appliedPromo.discountKobo)}
                      </span>
                    </div>
                  )}

                  {placedOrderSnapshot && discountKobo > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Discount</span>
                      <span className="tabular-nums">
                        −₦{formatNairaFromKobo(discountKobo)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between text-neutral-600">
                    <span>{deliveryType === "pickup" ? "Pickup" : "Delivery"}</span>
                    <span className="tabular-nums">
                      {deliveryType === "pickup"
                        ? "Free"
                        : deliveryFeeKobo > 0
                        ? `₦${formatNairaFromKobo(deliveryFeeKobo)}`
                        : !hasRealRates
                        ? "Confirmed with seller"
                        : "Free"}
                    </span>
                  </div>

                  {processingFeeKobo > 0 && (
                    <div className="flex justify-between text-neutral-600">
                      <span>Processing fee</span>
                      <span className="tabular-nums">
                        ₦{formatNairaFromKobo(processingFeeKobo)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between text-sm font-bold text-neutral-950 pt-1.5 border-t border-neutral-100">
                    <span>Total</span>
                    <span className="tabular-nums flex items-center gap-1.5">
                      {discountKobo > 0 && (
                        <span className="text-xs font-medium text-neutral-400 line-through">
                          ₦{formatNairaFromKobo(totalKobo + discountKobo)}
                        </span>
                      )}
                      <span>₦{formatNairaFromKobo(totalKobo)}</span>
                    </span>
                  </div>
                </div>

                {formError && (
                  <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                    {formError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={
                    hasCustomAccent
                      ? { backgroundColor: theme.accentHex, color: theme.accentTextHex }
                      : undefined
                  }
                  className="w-full h-12 rounded-lg bg-neutral-950 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    "Placing order..."
                  ) : (
                    <>
                      <span>Place Order ·</span>
                      {discountKobo > 0 && (
                        <span className="line-through opacity-65 font-normal tabular-nums">
                          ₦{formatNairaFromKobo(totalKobo + discountKobo)}
                        </span>
                      )}
                      <span className="tabular-nums">₦{formatNairaFromKobo(totalKobo)}</span>
                    </>
                  )}
                </button>

                <p className="text-[11px] text-neutral-500 text-center">
                  Items reserved for {CONFIG.HOLD_HOURS} hours · Direct bank transfer to{" "}
                  {businessName}
                </p>
              </div>
            </div>
          </form>
        )}
      </div>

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

      {createdOrderId && isPaymentSent && (
        <StorefrontFloatingWhatsapp
          whatsappNumber={whatsappNumber}
          phoneNumber={phoneNumber}
          businessName={businessName}
          bottomOffsetClass="bottom-5"
        />
      )}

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
        pickupEnabled={pickupEnabled}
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
